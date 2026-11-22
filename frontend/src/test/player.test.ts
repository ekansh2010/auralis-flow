import { describe, expect, it } from "vitest";
import { advance, type PlayerState } from "@/lib/player";
import type { Song } from "@/types/music";

const song = (id: string): Song => ({
  id,
  title: `Song ${id}`,
  artist: "A",
  artistId: "a1",
  album: "X",
  duration: 100,
  coverGradient: "#000",
  genre: "G",
  moods: [],
  plays: 0,
  year: 2024,
});

const queue = [song("1"), song("2"), song("3")];
const base: PlayerState = {
  currentSong: queue[0],
  queue,
  isPlaying: true,
  progress: 50,
  volume: 75,
  isShuffle: false,
  repeatMode: "off",
  isFloatingOpen: false,
};

describe("advance", () => {
  it("moves to the next song and resets progress", () => {
    const next = advance(base);
    expect(next.currentSong?.id).toBe("2");
    expect(next.progress).toBe(0);
    expect(next.isPlaying).toBe(true);
  });

  it("stops at the end of the queue when repeat is off", () => {
    const next = advance({ ...base, currentSong: queue[2] });
    expect(next.isPlaying).toBe(false);
    expect(next.currentSong?.id).toBe("3");
  });

  it("wraps around with repeat all", () => {
    expect(advance({ ...base, currentSong: queue[2], repeatMode: "all" }).currentSong?.id).toBe("1");
  });

  it("restarts the same song with repeat one", () => {
    const next = advance({ ...base, repeatMode: "one" });
    expect(next.currentSong?.id).toBe("1");
    expect(next.progress).toBe(0);
  });

  it("uses the random source when shuffling", () => {
    expect(advance({ ...base, isShuffle: true }, () => 0.99).currentSong?.id).toBe("3");
  });

  it("stops playback on an empty queue", () => {
    expect(advance({ ...base, queue: [] }).isPlaying).toBe(false);
  });
});
