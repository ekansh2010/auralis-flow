import { describe, expect, it } from "vitest";
import { buildAura, buildSetlist, JOURNEYS, moodColor, moodWeights, samplePath, songPoint, toAnchors } from "@/lib/moodMap";
import type { Mood, Song } from "@/types/music";

const mood = (id: string): Mood => ({ id, name: id, emoji: "", description: "", gradient: "linear-gradient(135deg, #111111, #22aa33)", songCount: 1 });
const IDS = ["happy", "focus", "calm", "energetic", "nostalgic", "melancholic", "party"];
const anchors = toAnchors(IDS.map(mood));
const at = (id: string) => anchors.find((a) => a.id === id)!;

const song = (id: string, moods: string[], extra: Partial<Song> = {}): Song => ({
  id, title: id, artist: id, artistId: `artist-${id}`, album: "", duration: 30, coverGradient: "", genre: "", moods, plays: 0, year: 2024,
  audioUrl: `https://a.example/${id}`, ...extra,
});
const pool = IDS.flatMap((m) => Array.from({ length: 6 }, (_, i) => song(`${m}-${i}`, [m])));
const still = () => 0;

describe("mood weights", () => {
  it("sum to 1 and favour the mood under the point", () => {
    for (const a of anchors) {
      const w = moodWeights(a, anchors);
      expect(Object.values(w).reduce((x, y) => x + y, 0)).toBeCloseTo(1);
      expect(Object.entries(w).sort((x, y) => y[1] - x[1])[0][0]).toBe(a.id);
    }
  });

  it("handles an empty map and points far from every mood", () => {
    expect(moodWeights({ x: 0, y: 0 }, [])).toEqual({});
    expect(moodWeights({ x: 40, y: 0 }, [at("party"), at("calm")])).toEqual({ party: 1 });
  });

  it("places unknown moods without stacking them", () => {
    const [a, b] = toAnchors([mood("dreamy"), mood("spooky")]);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.3);
  });
});

describe("samplePath", () => {
  it("spaces points evenly and keeps both ends", () => {
    const pts = samplePath([{ x: -1, y: 0 }, { x: 0.9, y: 0 }, { x: 1, y: 0 }], 5);
    expect(pts.map((p) => Math.round(p.x * 1000) / 1000 + 0)).toEqual([-1, -0.5, 0, 0.5, 1]);
  });

  it("copes with empty, single and zero-length paths", () => {
    expect(samplePath([], 3)).toEqual([]);
    expect(samplePath([{ x: 0, y: 1 }], 2)).toHaveLength(2);
    expect(samplePath([{ x: 0, y: 0 }, { x: 0, y: 0 }], 2)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }]);
  });
});

describe("buildSetlist", () => {
  it("starts in the first mood and ends in the last", () => {
    const stops = buildSetlist([at("melancholic"), at("happy")], pool, anchors, 8, still);
    expect(stops).toHaveLength(8);
    expect(stops[0].song.moods).toContain("melancholic");
    expect(stops[7].song.moods).toContain("happy");
  });

  it("never repeats a song and only uses playable ones", () => {
    const stops = buildSetlist([at("calm")], [...pool, ...pool, song("mute", ["calm"], { audioUrl: null })], anchors, 42);
    const ids = stops.map((s) => s.song.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain("mute");
  });

  it("avoids the same artist back to back when there is a choice", () => {
    const songs = [1, 2, 3].flatMap((i) => [song(`a${i}`, ["calm"], { artistId: "A" }), song(`b${i}`, ["calm"], { artistId: `B${i}` })]);
    const stops = buildSetlist([at("calm")], songs, anchors, 4, still);
    expect(stops[0].song.artistId).not.toBe(stops[1].song.artistId);
  });

  it("returns what it can when the catalogue is small or empty", () => {
    expect(buildSetlist([at("calm")], pool.slice(0, 2), anchors, 12)).toHaveLength(2);
    expect(buildSetlist([at("calm")], [], anchors, 12)).toEqual([]);
  });

  it("has presets that do what their name says", () => {
    const end = (id: string) => buildSetlist(JOURNEYS.find((j) => j.id === id)!.path, pool, anchors, 8, still)[7].song.moods[0];
    expect([end("unwind"), end("lift"), end("ignite"), end("rewind")]).toEqual(["calm", "happy", "party", "nostalgic"]);
  });
});

describe("aura and helpers", () => {
  it("shares add up and point to the dominant mood", () => {
    const aura = buildAura([song("1", ["melancholic"]), song("2", ["melancholic", "nostalgic"])], anchors)!;
    expect(aura.shares[0]).toMatchObject({ share: 0.75, anchor: { id: "melancholic" } });
    expect(aura.shares.reduce((n, s) => n + s.share, 0)).toBeCloseTo(1);
    expect(aura.title).toBe("The Midnight Drifter");
  });

  it("has nothing to show without moods", () => {
    expect(buildAura([song("1", [])], anchors)).toBeNull();
    expect(songPoint(song("1", ["unknown"]), anchors)).toBeNull();
  });

  it("reads a colour from a gradient", () => {
    expect(moodColor("linear-gradient(135deg, #111111, #22aa33)")).toBe("#22aa33");
    expect(moodColor("none")).toBe("#00d68f");
  });
});
