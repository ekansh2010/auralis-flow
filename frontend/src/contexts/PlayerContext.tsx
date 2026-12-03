import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Song } from '@/types/music';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/hooks/useMusic';
import {
  advance, clearUpcoming, dequeue, enqueue, enqueueNext, isPlayable, progressPercent, reorder, retreat, sleepFade,
  type PlayerState, type SleepTimer,
} from '@/lib/player';
import { loadSession, saveSession } from '@/lib/session';

interface PlayerContextType extends PlayerState {
  likedSongs: Set<string>;
  /** Seconds into the current track (from the audio element). */
  currentTime: number;
  /** Real duration of the loaded audio in seconds (30 for iTunes previews); falls back to catalogue duration. */
  duration: number;
  isBuffering: boolean;
  playSong: (song: Song) => void;
  playQueue: (songs: Song[], startIndex?: number) => void;
  togglePlay: () => void;
  nextSong: () => void;
  prevSong: () => void;
  seek: (progress: number) => void;
  setVolume: (volume: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  toggleFloating: () => void;
  toggleLike: (songId: string) => void;
  isLiked: (songId: string) => boolean;
  addToQueue: (song: Song) => void;
  playNext: (song: Song) => void;
  removeFromQueue: (songId: string) => void;
  moveInQueue: (songId: string, targetId: string) => void;
  clearQueue: () => void;
  /** Replaces what comes after the current song without interrupting it. */
  setUpcoming: (songs: Song[]) => void;
  sleepTimer: SleepTimer;
  /** Minutes until playback fades out, 'track' to stop after this song, null to cancel. */
  setSleepTimer: (value: number | 'track' | null) => void;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

const INITIAL_STATE: PlayerState = {
  currentSong: null,
  queue: [],
  isPlaying: false,
  progress: 0,
  volume: 75,
  isShuffle: false,
  repeatMode: 'off',
  isFloatingOpen: false,
};

const restoredProgress = (saved: NonNullable<ReturnType<typeof loadSession>>): number => {
  const song = saved.queue.find(s => s.id === saved.songId);
  return progressPercent(saved.time, song?.previewOnly ? 30 : song?.duration ?? 0);
};

/** Last session on this device, restored paused. */
const restoredState = (saved: ReturnType<typeof loadSession>): PlayerState =>
  saved
    ? {
        ...INITIAL_STATE,
        queue: saved.queue,
        currentSong: saved.queue.find(s => s.id === saved.songId) ?? null,
        volume: saved.volume,
        progress: restoredProgress(saved),
      }
    : INITIAL_STATE;

/** Consecutive unplayable tracks tolerated before playback stops (avoids looping over a dead queue). */
const MAX_CONSECUTIVE_FAILURES = 5;

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [saved] = useState(loadSession);
  const [state, setStateRaw] = useState<PlayerState>(() => restoredState(saved));
  const [currentTime, setCurrentTime] = useState(saved?.time ?? 0);
  const [sleepTimer, setSleepState] = useState<SleepTimer>(null);
  const sleepRef = useRef<SleepTimer>(null);
  /** Position to resume at once the restored track has loaded. */
  const resumeRef = useRef(saved ? { songId: saved.songId, time: saved.time } : null);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  // Anonymous listeners keep likes for this session only; signed-in likes live on the server.
  const [guestLikes, setGuestLikes] = useState<Set<string>>(() => new Set());

  /*
   * One HTMLAudioElement for the whole app. Transitions are applied synchronously
   * inside click handlers (not in effects) so play() runs within the user gesture,
   * which mobile browsers require before they allow audio.
   */
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stateRef = useRef(state);
  const failuresRef = useRef(0);

  const getAudio = useCallback((): HTMLAudioElement | null => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.volume = stateRef.current.volume / 100;
      audioRef.current = audio;
    }
    return audioRef.current;
  }, []);

  const setState = useCallback((next: PlayerState) => {
    stateRef.current = next;
    setStateRaw(next);
  }, []);

  /** Gives up after too many consecutive failures; returns true when playback was stopped. */
  const registerFailure = useCallback(
    (s: PlayerState): boolean => {
      failuresRef.current += 1;
      if (failuresRef.current >= Math.max(1, Math.min(s.queue.length, MAX_CONSECUTIVE_FAILURES))) {
        failuresRef.current = 0;
        setState({ ...s, isPlaying: false });
        return true;
      }
      return false;
    },
    [setState],
  );

  const applyRef = useRef<(next: PlayerState, opts?: { restart?: boolean }) => void>(() => undefined);

  /**
   * Applies a new player state to the audio element: loads the new source when the
   * song changed, restarts when asked, then plays or pauses. Songs without audio
   * (legacy demo data) are skipped.
   */
  const apply = useCallback(
    (next: PlayerState, opts: { restart?: boolean } = {}) => {
      const previous = stateRef.current.currentSong;
      setState(next);
      const audio = getAudio();
      if (!audio) return;
      const song = next.currentSong;
      if (!song) {
        audio.pause();
        return;
      }
      if (!isPlayable(song)) {
        audio.pause();
        audio.removeAttribute('src');
        setCurrentTime(0);
        setMediaDuration(0);
        if (next.isPlaying) {
          if (registerFailure(next)) {
            toast.error('No playable tracks in this queue.');
            return;
          }
          toast.info(`"${song.title}" has no audio — skipping`);
          const after = advance({ ...next, repeatMode: next.repeatMode === 'one' ? 'off' : next.repeatMode });
          if (after.currentSong?.id === song.id) setState({ ...after, isPlaying: false });
          else applyRef.current({ ...after, repeatMode: next.repeatMode });
        }
        return;
      }
      const changed = previous?.id !== song.id || audio.getAttribute('src') !== song.audioUrl;
      if (changed) {
        audio.src = song.audioUrl as string;
        if (opts.restart || resumeRef.current?.songId !== song.id) resumeRef.current = null;
        setCurrentTime(resumeRef.current?.time ?? 0);
        setMediaDuration(0);
        setIsBuffering(next.isPlaying);
      } else if (opts.restart) {
        try {
          audio.currentTime = 0;
        } catch {
          /* not seekable yet */
        }
        setCurrentTime(0);
      }
      if (next.isPlaying) {
        const result = audio.play();
        if (result && typeof result.catch === 'function') {
          result.catch((err: unknown) => {
            // Autoplay blocked (no user gesture yet) → show paused; the next tap plays.
            // Media errors are handled by the 'error' event below.
            if ((err as { name?: string })?.name === 'NotAllowedError') {
              setIsBuffering(false);
              setState({ ...stateRef.current, isPlaying: false });
            }
          });
        }
      } else {
        audio.pause();
        setIsBuffering(false);
      }
    },
    [getAudio, setState, registerFailure],
  );
  applyRef.current = apply;

  // Wire audio element events once.
  useEffect(() => {
    const audio = getAudio();
    if (!audio) return;
    const onTime = () => {
      setCurrentTime(audio.currentTime);
      stateRef.current = { ...stateRef.current, progress: progressPercent(audio.currentTime, audio.duration) };
      setStateRaw(stateRef.current);
    };
    const onMeta = () => {
      setMediaDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      const resume = resumeRef.current;
      if (resume && Number.isFinite(audio.duration) && audio.duration > 0) {
        resumeRef.current = null;
        if (resume.time < audio.duration - 1) audio.currentTime = resume.time;
      }
    };
    const onPlaying = () => {
      setIsBuffering(false);
      failuresRef.current = 0;
    };
    const onWaiting = () => setIsBuffering(true);
    const onEnded = () => {
      const s = stateRef.current;
      if (sleepRef.current?.mode === 'track') {
        sleepRef.current = null;
        setSleepState(null);
        const after = advance({ ...s, repeatMode: s.repeatMode === 'one' ? 'off' : s.repeatMode });
        applyRef.current({ ...after, repeatMode: s.repeatMode, isPlaying: false });
        return;
      }
      if (s.repeatMode === 'one') applyRef.current({ ...s, progress: 0 }, { restart: true });
      else applyRef.current(advance(s));
    };
    const onError = () => {
      const s = stateRef.current;
      if (!s.currentSong || !audio.getAttribute('src')) return;
      setIsBuffering(false);
      if (registerFailure(s)) {
        toast.error('Playback failed. Please try again later.');
        return;
      }
      toast.error(`Couldn't play "${s.currentSong.title}" — skipping`);
      const after = advance({ ...s, repeatMode: s.repeatMode === 'one' ? 'off' : s.repeatMode });
      applyRef.current({ ...after, repeatMode: s.repeatMode });
    };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [getAudio, registerFailure]);

  // Stop audio when the provider unmounts.
  useEffect(() => () => audioRef.current?.pause(), []);

  const likesQuery = useQuery({ queryKey: queryKeys.likes, queryFn: api.me.likes, enabled: isAuthenticated });
  const serverLikes = likesQuery.data?.songIds;
  const likedSongs = useMemo(
    () => (isAuthenticated ? new Set(serverLikes ?? []) : guestLikes),
    [isAuthenticated, serverLikes, guestLikes],
  );

  const currentId = state.currentSong?.id;
  const currentPlayable = isPlayable(state.currentSong);

  // Record a play (global counter + personal history) whenever a new playable track starts.
  const authRef = useRef(isAuthenticated);
  useEffect(() => {
    authRef.current = isAuthenticated;
  }, [isAuthenticated]);
  const recordedRef = useRef<string | null>(null);
  const isPlayingNow = state.isPlaying;
  useEffect(() => {
    if (recordedRef.current !== currentId) recordedRef.current = null;
    // A restored song does not count as a play until the listener presses play.
    if (!currentId || !currentPlayable || !isPlayingNow || recordedRef.current === currentId) return;
    recordedRef.current = currentId;
    api.songs
      .play(currentId)
      .then(() => {
        if (authRef.current) queryClient.invalidateQueries({ queryKey: queryKeys.history });
      })
      .catch(() => undefined); // analytics must never break playback
  }, [currentId, currentPlayable, isPlayingNow, queryClient]);

  const playSong = useCallback(
    (song: Song) => {
      const prev = stateRef.current;
      failuresRef.current = 0;
      apply(
        {
          ...prev,
          currentSong: song,
          queue: prev.queue.some(s => s.id === song.id) ? prev.queue : [...prev.queue, song],
          isPlaying: true,
          progress: 0,
        },
        { restart: true },
      );
    },
    [apply],
  );

  const playQueue = useCallback(
    (songs: Song[], startIndex = 0) => {
      failuresRef.current = 0;
      apply(
        { ...stateRef.current, queue: songs, currentSong: songs[startIndex] || null, isPlaying: songs.length > 0, progress: 0 },
        { restart: true },
      );
    },
    [apply],
  );

  const togglePlay = useCallback(() => {
    const prev = stateRef.current;
    if (!prev.currentSong) return;
    failuresRef.current = 0;
    apply({ ...prev, isPlaying: !prev.isPlaying });
  }, [apply]);

  const nextSong = useCallback(() => {
    const prev = stateRef.current;
    // An explicit "next" always moves on, even with repeat-one.
    const next = advance({ ...prev, repeatMode: prev.repeatMode === 'one' ? 'all' : prev.repeatMode });
    apply({ ...next, repeatMode: prev.repeatMode }, { restart: true });
  }, [apply]);

  const prevSong = useCallback(() => {
    const time = audioRef.current?.currentTime ?? 0;
    apply(retreat(stateRef.current, time), { restart: true });
  }, [apply]);

  const seek = useCallback(
    (progress: number) => {
      const pct = Math.max(0, Math.min(100, progress));
      const audio = audioRef.current;
      if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (pct / 100) * audio.duration;
        setCurrentTime(audio.currentTime);
      } else if (resumeRef.current && stateRef.current.currentSong) {
        // A restored song has no audio loaded yet: remember where to start it.
        const song = stateRef.current.currentSong;
        resumeRef.current = { songId: song.id, time: (pct / 100) * (song.previewOnly ? 30 : song.duration) };
        setCurrentTime(resumeRef.current.time);
      }
      setState({ ...stateRef.current, progress: pct });
    },
    [setState],
  );

  const setVolume = useCallback(
    (volume: number) => {
      const v = Math.max(0, Math.min(100, volume));
      const audio = getAudio();
      if (audio) audio.volume = v / 100;
      setState({ ...stateRef.current, volume: v });
    },
    [getAudio, setState],
  );

  const toggleShuffle = useCallback(() => setState({ ...stateRef.current, isShuffle: !stateRef.current.isShuffle }), [setState]);

  const cycleRepeat = useCallback(() => {
    const prev = stateRef.current;
    setState({ ...prev, repeatMode: prev.repeatMode === 'off' ? 'all' : prev.repeatMode === 'all' ? 'one' : 'off' });
  }, [setState]);

  const toggleFloating = useCallback(
    () => setState({ ...stateRef.current, isFloatingOpen: !stateRef.current.isFloatingOpen }),
    [setState],
  );

  const edit = useCallback((change: (s: PlayerState) => PlayerState) => setState(change(stateRef.current)), [setState]);
  const addToQueue = useCallback((song: Song) => edit(s => enqueue(s, song)), [edit]);
  const playNext = useCallback((song: Song) => edit(s => enqueueNext(s, song)), [edit]);
  const removeFromQueue = useCallback((songId: string) => edit(s => dequeue(s, songId)), [edit]);
  const moveInQueue = useCallback((songId: string, targetId: string) => edit(s => reorder(s, songId, targetId)), [edit]);
  const clearQueue = useCallback(() => edit(clearUpcoming), [edit]);
  const setUpcoming = useCallback(
    (songs: Song[]) =>
      edit(s => ({ ...s, queue: s.currentSong ? [s.currentSong, ...songs.filter(x => x.id !== s.currentSong?.id)] : songs })),
    [edit],
  );

  const setSleepTimer = useCallback((value: number | 'track' | null) => {
    const next: SleepTimer =
      value === null ? null : value === 'track' ? { mode: 'track' } : { mode: 'time', endsAt: Date.now() + value * 60_000 };
    sleepRef.current = next;
    setSleepState(next);
    if (audioRef.current) audioRef.current.volume = stateRef.current.volume / 100;
  }, []);

  // Fade out over the last seconds, then pause and give the volume back.
  useEffect(() => {
    if (sleepTimer?.mode !== 'time') return;
    const id = setInterval(() => {
      const remaining = sleepTimer.endsAt - Date.now();
      const audio = audioRef.current;
      if (remaining > 0) {
        if (audio) audio.volume = (stateRef.current.volume / 100) * sleepFade(remaining);
        return;
      }
      applyRef.current({ ...stateRef.current, isPlaying: false });
      sleepRef.current = null;
      setSleepState(null);
      if (audio) audio.volume = stateRef.current.volume / 100;
    }, 250);
    return () => clearInterval(id);
  }, [sleepTimer]);

  // Save the session when the queue changes, every few seconds, and when the page is left.
  const volume = state.volume;
  const queue = state.queue;
  useEffect(() => {
    const save = () => {
      const s = stateRef.current;
      if (!s.currentSong) return;
      const time = resumeRef.current?.time ?? audioRef.current?.currentTime ?? 0;
      saveSession({ queue: s.queue, songId: s.currentSong.id, time, volume: s.volume });
    };
    save();
    const id = setInterval(save, 5000);
    window.addEventListener('pagehide', save);
    return () => {
      clearInterval(id);
      window.removeEventListener('pagehide', save);
    };
  }, [queue, currentId, volume]);

  // Lock-screen / hardware media keys (Media Session API) when available.
  const currentSong = state.currentSong;
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !currentSong) return;
    const session = navigator.mediaSession;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        session.metadata = new MediaMetadata({
          title: currentSong.title,
          artist: currentSong.artist,
          album: currentSong.album,
          artwork: currentSong.artworkUrl ? [{ src: currentSong.artworkUrl, sizes: '600x600', type: 'image/jpeg' }] : [],
        });
      }
      session.setActionHandler('play', () => applyRef.current({ ...stateRef.current, isPlaying: true }));
      session.setActionHandler('pause', () => applyRef.current({ ...stateRef.current, isPlaying: false }));
      session.setActionHandler('nexttrack', nextSong);
      session.setActionHandler('previoustrack', prevSong);
      session.setActionHandler('seekto', details => {
        const audio = audioRef.current;
        if (audio && typeof details.seekTime === 'number') audio.currentTime = details.seekTime;
      });
    } catch {
      /* not every browser supports every action */
    }
  }, [currentSong, nextSong, prevSong]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator && currentSong) {
      try {
        navigator.mediaSession.playbackState = state.isPlaying ? 'playing' : 'paused';
      } catch {
        /* ignore */
      }
    }
  }, [state.isPlaying, currentSong]);

  const toggleLike = useCallback(
    (songId: string) => {
      if (!isAuthenticated) {
        setGuestLikes(prev => {
          const next = new Set(prev);
          if (next.has(songId)) next.delete(songId);
          else next.add(songId);
          return next;
        });
        return;
      }

      const wasLiked = likedSongs.has(songId);
      // Optimistic update, reconciled with the server afterwards.
      queryClient.setQueryData<{ songIds: string[]; songs: Song[] }>(queryKeys.likes, old => {
        const ids = old?.songIds ?? [];
        return {
          songIds: wasLiked ? ids.filter(id => id !== songId) : [songId, ...ids],
          songs: wasLiked ? (old?.songs ?? []).filter(s => s.id !== songId) : old?.songs ?? [],
        };
      });
      (wasLiked ? api.me.unlike(songId) : api.me.like(songId))
        .catch(() => toast.error('Could not update your likes. Please try again.'))
        .finally(() => {
          queryClient.invalidateQueries({ queryKey: queryKeys.likes });
          queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
          queryClient.invalidateQueries({ queryKey: ['recommendations'] });
        });
    },
    [isAuthenticated, likedSongs, queryClient],
  );

  const isLiked = useCallback((songId: string) => likedSongs.has(songId), [likedSongs]);

  const duration = mediaDuration || (state.currentSong?.previewOnly ? 30 : state.currentSong?.duration) || 0;

  return (
    <PlayerContext.Provider
      value={{
        ...state,
        likedSongs,
        currentTime,
        duration,
        isBuffering,
        playSong,
        playQueue,
        togglePlay,
        nextSong,
        prevSong,
        seek,
        setVolume,
        toggleShuffle,
        cycleRepeat,
        toggleFloating,
        toggleLike,
        isLiked,
        addToQueue,
        playNext,
        removeFromQueue,
        moveInQueue,
        clearQueue,
        setUpcoming,
        sleepTimer,
        setSleepTimer,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => {
  const context = useContext(PlayerContext);
  if (!context) throw new Error('usePlayer must be used within a PlayerProvider');
  return context;
};
