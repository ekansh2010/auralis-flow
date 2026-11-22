import type { Song } from "@/types/music";

export interface PlayerState {
  currentSong: Song | null;
  queue: Song[];
  isPlaying: boolean;
  progress: number; // 0-100
  volume: number; // 0-100
  isShuffle: boolean;
  repeatMode: "off" | "all" | "one";
  isFloatingOpen: boolean;
}

/** Pure "advance to next track" transition shared by the skip button and auto-advance. */
export const advance = (prev: PlayerState, random: () => number = Math.random): PlayerState => {
  if (prev.repeatMode === "one") return { ...prev, progress: 0 };
  if (prev.queue.length === 0) return { ...prev, isPlaying: false, progress: 0 };

  const currentIndex = prev.queue.findIndex((s) => s.id === prev.currentSong?.id);
  let nextIndex: number;
  if (prev.isShuffle) {
    nextIndex = Math.floor(random() * prev.queue.length);
  } else {
    nextIndex = currentIndex + 1;
    if (nextIndex >= prev.queue.length) {
      if (prev.repeatMode !== "all") return { ...prev, isPlaying: false, progress: 0 };
      nextIndex = 0;
    }
  }
  return { ...prev, currentSong: prev.queue[nextIndex] || prev.currentSong, progress: 0 };
};
