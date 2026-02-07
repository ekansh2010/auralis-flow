import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { Song, songs as allSongs } from '@/data/mockData';

interface PlayerState {
  currentSong: Song | null;
  queue: Song[];
  isPlaying: boolean;
  progress: number; // 0-100
  volume: number; // 0-100
  isShuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  isFloatingOpen: boolean;
  likedSongs: Set<string>;
}

interface PlayerContextType extends PlayerState {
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
  const [state, setState] = useState<PlayerState>({
    currentSong: null,
    queue: [],
    isPlaying: false,
    progress: 0,
    volume: 75,
    isShuffle: false,
    repeatMode: 'off',
    isFloatingOpen: false,
    likedSongs: new Set(allSongs.filter(s => s.liked).map(s => s.id)),
  });

  const progressInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  // Simulate playback progress
  useEffect(() => {
    if (state.isPlaying && state.currentSong) {
      progressInterval.current = setInterval(() => {
        setState(prev => {
          const newProgress = prev.progress + (100 / (prev.currentSong?.duration || 240));
          if (newProgress >= 100) {
            // Auto next
            return prev;
          }
          return { ...prev, progress: Math.min(newProgress, 100) };
        });
      }, 1000);
    } else if (progressInterval.current) {
      clearInterval(progressInterval.current);
    }
    return () => {
      if (progressInterval.current) clearInterval(progressInterval.current);
    };
  }, [state.isPlaying, state.currentSong?.id]);

  // Auto-advance when song ends
  useEffect(() => {
    if (state.progress >= 99.5 && state.isPlaying) {
      nextSong();
    }
  }, [state.progress]);

  const playSong = useCallback((song: Song) => {
    setState(prev => ({
      ...prev,
      currentSong: song,
      isPlaying: true,
      progress: 0,
    }));
  }, []);

  const playQueue = useCallback((songs: Song[], startIndex = 0) => {
    setState(prev => ({
      ...prev,
      queue: songs,
      currentSong: songs[startIndex] || null,
      isPlaying: true,
      progress: 0,
    }));
  }, []);

  const togglePlay = useCallback(() => {
    setState(prev => ({ ...prev, isPlaying: !prev.isPlaying }));
  }, []);

  const nextSong = useCallback(() => {
    setState(prev => {
      const currentIndex = prev.queue.findIndex(s => s.id === prev.currentSong?.id);
      let nextIndex: number;

      if (prev.repeatMode === 'one') {
        return { ...prev, progress: 0 };
      }

      if (prev.isShuffle) {
        nextIndex = Math.floor(Math.random() * prev.queue.length);
      } else {
        nextIndex = currentIndex + 1;
        if (nextIndex >= prev.queue.length) {
          nextIndex = prev.repeatMode === 'all' ? 0 : currentIndex;
          if (prev.repeatMode !== 'all') {
            return { ...prev, isPlaying: false, progress: 0 };
          }
        }
      }

      return {
        ...prev,
        currentSong: prev.queue[nextIndex] || prev.currentSong,
        progress: 0,
      };
    });
  }, []);

  const prevSong = useCallback(() => {
    setState(prev => {
      if (prev.progress > 5) {
        return { ...prev, progress: 0 };
      }
      const currentIndex = prev.queue.findIndex(s => s.id === prev.currentSong?.id);
      const prevIndex = Math.max(0, currentIndex - 1);
      return {
        ...prev,
        currentSong: prev.queue[prevIndex] || prev.currentSong,
        progress: 0,
      };
    });
  }, []);

  const seek = useCallback((progress: number) => {
    setState(prev => ({ ...prev, progress: Math.max(0, Math.min(100, progress)) }));
  }, []);

  const setVolume = useCallback((volume: number) => {
    setState(prev => ({ ...prev, volume: Math.max(0, Math.min(100, volume)) }));
  }, []);

  const toggleShuffle = useCallback(() => {
    setState(prev => ({ ...prev, isShuffle: !prev.isShuffle }));
  }, []);

  const cycleRepeat = useCallback(() => {
    setState(prev => ({
      ...prev,
      repeatMode: prev.repeatMode === 'off' ? 'all' : prev.repeatMode === 'all' ? 'one' : 'off',
    }));
  }, []);

  const toggleFloating = useCallback(() => {
    setState(prev => ({ ...prev, isFloatingOpen: !prev.isFloatingOpen }));
  }, []);

  const toggleLike = useCallback((songId: string) => {
    setState(prev => {
      const newLiked = new Set(prev.likedSongs);
      if (newLiked.has(songId)) {
        newLiked.delete(songId);
      } else {
        newLiked.add(songId);
      }
      return { ...prev, likedSongs: newLiked };
    });
  }, []);

  const isLiked = useCallback((songId: string) => {
    return state.likedSongs.has(songId);
  }, [state.likedSongs]);

  const addToQueue = useCallback((song: Song) => {
    setState(prev => ({
      ...prev,
      queue: [...prev.queue, song],
    }));
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        ...state,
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
