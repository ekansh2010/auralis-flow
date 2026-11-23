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

/** A song can be played when it has an audio URL (demo songs have none). */
export const isPlayable = (song: Song | null | undefined): boolean => Boolean(song?.audioUrl);

/** Seconds after which "previous" restarts the current track instead of going back. */
export const RESTART_THRESHOLD_SECONDS = 3;

/** Pure "previous" transition: restart when past the threshold, else step back in the queue. */
export const retreat = (prev: PlayerState, currentTimeSeconds: number): PlayerState => {
  if (currentTimeSeconds > RESTART_THRESHOLD_SECONDS || prev.queue.length === 0) return { ...prev, progress: 0 };
  const currentIndex = prev.queue.findIndex((s) => s.id === prev.currentSong?.id);
  const prevIndex = Math.max(0, currentIndex - 1);
  return { ...prev, currentSong: prev.queue[prevIndex] || prev.currentSong, progress: 0 };
};

/** Progress percentage from media time, robust to NaN/Infinity durations while metadata loads. */
export const progressPercent = (currentTime: number, duration: number): number =>
  Number.isFinite(duration) && duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

/** Human label for where a track's audio comes from (shown next to the player). */
export const sourceLabel = (song: Song): string | null => {
  if (song.source === "jamendo") return "Full track · Jamendo";
  if (song.previewOnly || song.source === "itunes") return "30s preview";
  if (!song.audioUrl) return "Demo · no audio";
  return null;
};
