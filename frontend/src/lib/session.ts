import type { Song } from "@/types/music";

/** Remembers what was playing on this device so a reload picks up where you left off. */
export interface SavedSession {
  queue: Song[];
  songId: string;
  time: number;
  volume: number;
}

export const SESSION_KEY = "aurolis-session";
const MAX_QUEUE = 60;

export const saveSession = (s: SavedSession): void => {
  try {
    const at = Math.max(0, s.queue.findIndex((q) => q.id === s.songId));
    // Keep a window around the current song so long queues stay small.
    const from = Math.max(0, Math.min(at - 10, s.queue.length - MAX_QUEUE));
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...s, queue: s.queue.slice(from, from + MAX_QUEUE) }));
  } catch {
    /* storage unavailable */
  }
};

const bounded = (v: unknown, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : fallback;

export const loadSession = (): SavedSession | null => {
  try {
    const raw = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as SavedSession | null;
    if (!raw || !Array.isArray(raw.queue)) return null;
    const queue = raw.queue.filter(
      (s) => s && typeof s.id === "string" && typeof s.title === "string" && Array.isArray(s.moods),
    );
    if (!queue.some((s) => s.id === raw.songId)) return null;
    return { queue, songId: raw.songId, time: bounded(raw.time, 86_400, 0), volume: bounded(raw.volume, 100, 75) };
  } catch {
    return null;
  }
};
