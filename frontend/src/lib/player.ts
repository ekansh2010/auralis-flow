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
    // Never shuffle straight back into the song that just played.
    if (nextIndex === currentIndex && prev.queue.length > 1) nextIndex = (nextIndex + 1) % prev.queue.length;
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

/* ---------- Queue editing (pure) ---------- */

/** Adds to the end. A song is queued at most once, because position is looked up by id. */
export const enqueue = (prev: PlayerState, song: Song): PlayerState =>
  prev.queue.some((s) => s.id === song.id) ? prev : { ...prev, queue: [...prev.queue, song] };

/** Puts a song right after the current one, moving it if it was already queued. */
export const enqueueNext = (prev: PlayerState, song: Song): PlayerState => {
  if (song.id === prev.currentSong?.id) return prev;
  const rest = prev.queue.filter((s) => s.id !== song.id);
  const at = rest.findIndex((s) => s.id === prev.currentSong?.id);
  return { ...prev, queue: [...rest.slice(0, at + 1), song, ...rest.slice(at + 1)] };
};

/** Removes a queued song. The current song stays: skip it instead. */
export const dequeue = (prev: PlayerState, songId: string): PlayerState =>
  songId === prev.currentSong?.id ? prev : { ...prev, queue: prev.queue.filter((s) => s.id !== songId) };

/** Moves a song so it takes the place of another. */
export const reorder = (prev: PlayerState, songId: string, targetId: string): PlayerState => {
  const from = prev.queue.findIndex((s) => s.id === songId);
  const to = prev.queue.findIndex((s) => s.id === targetId);
  if (from < 0 || to < 0 || from === to) return prev;
  const queue = [...prev.queue];
  const [moved] = queue.splice(from, 1);
  queue.splice(to, 0, moved);
  return { ...prev, queue };
};

/** Drops everything after the current song. */
export const clearUpcoming = (prev: PlayerState): PlayerState => {
  const at = prev.queue.findIndex((s) => s.id === prev.currentSong?.id);
  return { ...prev, queue: prev.queue.slice(0, at + 1) };
};

/* ---------- Sleep timer (pure) ---------- */

export type SleepTimer = { mode: "time"; endsAt: number } | { mode: "track" } | null;
export const SLEEP_FADE_MS = 12_000;

/** Volume multiplier while the timer runs out: 1 until the last seconds, then a fade to 0. */
export const sleepFade = (remainingMs: number): number => Math.max(0, Math.min(1, remainingMs / SLEEP_FADE_MS));
