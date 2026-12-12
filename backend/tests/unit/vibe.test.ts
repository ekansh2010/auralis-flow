import { describe, expect, it } from "vitest";
import { sanitizeVibe, scoreSongs, type Vibe } from "../../src/services/vibe.service";

const vibe: Vibe = {
  title: "Rainy Window",
  description: "",
  seen: "",
  moods: [{ id: "calm", weight: 0.7 }, { id: "melancholic", weight: 0.3 }],
  energy: 0.2,
  genres: ["Acoustic"],
  keywords: ["rain", "piano"],
  palette: ["#111111", "#222222", "#333333"],
};

const song = (id: string, artistId: string, moods: string[], genre = "Pop", tags: string[] = [], popularity = 0) => ({
  id, artistId, moods, genre, tags, title: id, sourceRank: 0, popularity, plays: 0,
});

describe("scoreSongs", () => {
  it("ranks mood, genre and keyword matches above unrelated songs", () => {
    const ranked = scoreSongs(
      [
        song("party-anthem", "a1", ["party", "energetic"], "EDM"),
        song("rain-piano", "a2", ["calm"], "Acoustic", ["piano", "rain"]),
        song("sad-song", "a3", ["melancholic"], "Indie"),
      ],
      vibe,
    );
    expect(ranked.map((r) => r.id)).toEqual(["rain-piano", "sad-song", "party-anthem"]);
    expect(ranked[0].reasons).toEqual(["Calm", "Acoustic", "rain"]);
  });

  it("keeps the mix varied with at most two songs per artist", () => {
    const songs = Array.from({ length: 5 }, (_, i) => song(`s${i}`, "same-artist", ["calm"], "Acoustic"));
    songs.push(song("other", "a2", ["calm"]));
    const ranked = scoreSongs(songs, vibe);
    expect(ranked.filter((r) => r.id.startsWith("s"))).toHaveLength(2);
    expect(ranked.map((r) => r.id)).toContain("other");
  });

  it("is deterministic and respects the limit", () => {
    const songs = Array.from({ length: 40 }, (_, i) => song(`t${i}`, `a${i}`, ["calm"]));
    expect(scoreSongs(songs, vibe, 10)).toEqual(scoreSongs(songs, vibe, 10));
    expect(scoreSongs(songs, vibe, 10)).toHaveLength(10);
  });
});

describe("sanitizeVibe", () => {
  it("drops unknown moods and genres, normalises weights and repairs bad colours", () => {
    const v = sanitizeVibe(
      {
        title: '"Golden Hour"',
        moods: [{ id: "happy", weight: 3 }, { id: "not-a-mood", weight: 5 }, { id: "calm", weight: 1 }],
        energy: 7,
        genres: ["acoustic", "Made Up Genre"],
        keywords: ["Sunset", "sunset", ""],
        palette: ["#ffaa00", "orange"],
      },
      ["Acoustic", "Pop"],
    );
    expect(v.title).toBe("Golden Hour");
    expect(v.moods).toEqual([{ id: "happy", weight: 0.75 }, { id: "calm", weight: 0.25 }]);
    expect(v.energy).toBe(1);
    expect(v.genres).toEqual(["Acoustic"]);
    expect(v.keywords).toEqual(["sunset"]);
    expect(v.palette).toHaveLength(3);
  });

  it("falls back to a calm mood when the model returns none", () => {
    expect(sanitizeVibe({}, []).moods).toEqual([{ id: "calm", weight: 1 }]);
  });
});
