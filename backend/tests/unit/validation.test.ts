import { describe, expect, it } from "vitest";
import { cssGradient } from "../../src/validation/common";
import { registerSchema, updateProfileSchema } from "../../src/validation/auth.validation";
import { createPlaylistSchema } from "../../src/validation/playlist.validation";
import { songQuery } from "../../src/validation/catalog.validation";
import { SEED_ARTISTS, SEED_MOODS, SEED_PLAYLISTS, SEED_SONGS } from "../../src/database/seedData";

describe("cssGradient", () => {
  it.each(["linear-gradient(135deg, #0f0c29, #302b63, #24243e)", "radial-gradient(circle, #fff, #000)", "linear-gradient(90deg, rgba(0, 0, 0, 0.5), #fff)", "#abc", "#11223344"])(
    "accepts %s",
    (v) => expect(cssGradient.safeParse(v).success).toBe(true),
  );

  it.each(["url(javascript:alert(1))", "red; background: url(x)", "linear-gradient(red, url(x))", "<script>", "expression(alert(1))"])(
    "rejects %s",
    (v) => expect(cssGradient.safeParse(v).success).toBe(false),
  );

  it("accepts every seeded gradient", () => {
    const all = [...SEED_SONGS.map((s) => s.coverGradient), ...SEED_ARTISTS.map((a) => a.avatarGradient), ...SEED_MOODS.map((m) => m.gradient), ...SEED_PLAYLISTS.map((p) => p.coverGradient)];
    for (const g of all) expect(cssGradient.safeParse(g).success, g).toBe(true);
  });
});

describe("registerSchema", () => {
  it("normalises email and trims username", () => {
    const parsed = registerSchema.parse({ username: "  nova ", email: " NOVA@Example.COM ", password: "Password1" });
    expect(parsed).toEqual({ username: "nova", email: "nova@example.com", password: "Password1" });
  });

  it("rejects unknown keys", () => {
    expect(registerSchema.safeParse({ username: "nova", email: "a@b.co", password: "Password1", role: "admin" }).success).toBe(false);
  });
});

describe("updateProfileSchema", () => {
  it("requires at least one field", () => {
    expect(updateProfileSchema.safeParse({}).success).toBe(false);
    expect(updateProfileSchema.safeParse({ theme: "solar" }).success).toBe(true);
  });
});

describe("createPlaylistSchema", () => {
  it("applies defaults", () => {
    expect(createPlaylistSchema.parse({ name: "Mix" })).toMatchObject({ description: "", songIds: [], isPublic: false, editorial: false });
  });
});

describe("songQuery", () => {
  it("coerces numbers and defaults sort", () => {
    expect(songQuery.parse({ page: "2", limit: "10" })).toMatchObject({ page: 2, limit: 10, sort: "popular" });
  });
});
