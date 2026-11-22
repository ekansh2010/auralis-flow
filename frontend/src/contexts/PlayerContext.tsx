import React, { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Song } from '@/types/music';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys } from '@/hooks/useMusic';
import { advance, type PlayerState } from '@/lib/player';

interface PlayerContextType extends PlayerState {
  likedSongs: Set<string>;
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
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [state, setState] = useState<PlayerState>({
    currentSong: null,
    queue: [],
    isPlaying: false,
    progress: 0,
    volume: 75,
    isShuffle: false,
    repeatMode: 'off',
    isFloatingOpen: false,
  });
  // Anonymous listeners keep likes for this session only; signed-in likes live on the server.
  const [guestLikes, setGuestLikes] = useState<Set<string>>(() => new Set());

  const likesQuery = useQuery({ queryKey: queryKeys.likes, queryFn: api.me.likes, enabled: isAuthenticated });
  const serverLikes = likesQuery.data?.songIds;
  const likedSongs = useMemo(
    () => (isAuthenticated ? new Set(serverLikes ?? []) : guestLikes),
    [isAuthenticated, serverLikes, guestLikes],
  );

  const currentId = state.currentSong?.id;
  const duration = state.currentSong?.duration || 240;

  // Simulate playback progress; auto-advance when a track finishes.
  useEffect(() => {
    if (!state.isPlaying || !currentId) return;
    const interval = setInterval(() => {
      setState(prev => {
        const next = prev.progress + 100 / duration;
        return next >= 99.5 ? advance(prev) : { ...prev, progress: next };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [state.isPlaying, currentId, duration]);

  // Record a play (global counter + personal history) whenever a new track starts.
  const authRef = useRef(isAuthenticated);
  useEffect(() => {
    authRef.current = isAuthenticated;
  }, [isAuthenticated]);
  useEffect(() => {
    if (!currentId) return;
    api.songs
      .play(currentId)
      .then(() => {
        if (authRef.current) queryClient.invalidateQueries({ queryKey: queryKeys.history });
      })
      .catch(() => undefined); // analytics must never break playback
  }, [currentId, queryClient]);

  const playSong = useCallback((song: Song) => {
    setState(prev => ({
      ...prev,
      currentSong: song,
      queue: prev.queue.some(s => s.id === song.id) ? prev.queue : [...prev.queue, song],
      isPlaying: true,
      progress: 0,
    }));
  }, []);

  const playQueue = useCallback((songs: Song[], startIndex = 0) => {
    setState(prev => ({ ...prev, queue: songs, currentSong: songs[startIndex] || null, isPlaying: songs.length > 0, progress: 0 }));
  }, []);

  const togglePlay = useCallback(() => setState(prev => ({ ...prev, isPlaying: !prev.isPlaying })), []);

  const nextSong = useCallback(() => setState(prev => advance(prev)), []);

  const prevSong = useCallback(() => {
    setState(prev => {
      if (prev.progress > 5) return { ...prev, progress: 0 };
      const currentIndex = prev.queue.findIndex(s => s.id === prev.currentSong?.id);
      const prevIndex = Math.max(0, currentIndex - 1);
      return { ...prev, currentSong: prev.queue[prevIndex] || prev.currentSong, progress: 0 };
    });
  }, []);

  const seek = useCallback((progress: number) => {
    setState(prev => ({ ...prev, progress: Math.max(0, Math.min(100, progress)) }));
  }, []);

  const setVolume = useCallback((volume: number) => {
    setState(prev => ({ ...prev, volume: Math.max(0, Math.min(100, volume)) }));
  }, []);

  const toggleShuffle = useCallback(() => setState(prev => ({ ...prev, isShuffle: !prev.isShuffle })), []);

  const cycleRepeat = useCallback(() => {
    setState(prev => ({
      ...prev,
      repeatMode: prev.repeatMode === 'off' ? 'all' : prev.repeatMode === 'all' ? 'one' : 'off',
    }));
  }, []);

  const toggleFloating = useCallback(() => setState(prev => ({ ...prev, isFloatingOpen: !prev.isFloatingOpen })), []);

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

  const addToQueue = useCallback((song: Song) => {
    setState(prev => ({ ...prev, queue: [...prev.queue, song] }));
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        ...state,
        likedSongs,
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
