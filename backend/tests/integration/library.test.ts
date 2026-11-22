import { beforeEach, describe, expect, it } from "vitest";
import { api, auth, registerUser, seedCatalog } from "../helpers";
import { Play } from "../../src/models";

beforeEach(seedCatalog);

describe("likes", () => {
  it("requires authentication", async () => {
    expect((await api().get("/api/me/likes")).status).toBe(401);
    expect((await api().put("/api/me/likes/1")).status).toBe(401);
    expect((await api().delete("/api/me/likes/1")).status).toBe(401);
  });

  it("likes are idempotent and listed newest first", async () => {
    const u = await registerUser();
    expect((await api().put("/api/me/likes/3").set(auth(u.token))).status).toBe(201);
    expect((await api().put("/api/me/likes/3").set(auth(u.token))).status).toBe(200);
    await new Promise((r) => setTimeout(r, 5));
    await api().put("/api/me/likes/7").set(auth(u.token));

    const res = await api().get("/api/me/likes").set(auth(u.token));
    expect(res.body.songIds).toEqual(["7", "3"]);
    expect(res.body.songs.map((s: { title: string }) => s.title)).toEqual(["Golden Hour", "Solar Flare"]);
  });

  it("unlike is idempotent; unknown songs 404 on like", async () => {
    const u = await registerUser();
    await api().put("/api/me/likes/3").set(auth(u.token));
    expect((await api().delete("/api/me/likes/3").set(auth(u.token))).status).toBe(204);
    expect((await api().delete("/api/me/likes/3").set(auth(u.token))).status).toBe(204);
    expect((await api().get("/api/me/likes").set(auth(u.token))).body.songIds).toEqual([]);
    expect((await api().put("/api/me/likes/nope").set(auth(u.token))).status).toBe(404);
  });

  it("likes are private per user", async () => {
    const a = await registerUser();
    const b = await registerUser();
    await api().put("/api/me/likes/1").set(auth(a.token));
    expect((await api().get("/api/me/likes").set(auth(b.token))).body.songIds).toEqual([]);
  });
});

describe("history", () => {
  it("returns distinct recently played songs, newest first", async () => {
    const u = await registerUser();
    await Play.insertMany([
      { userId: u.user.id, songId: "1", playedAt: new Date("2026-01-01") },
      { userId: u.user.id, songId: "2", playedAt: new Date("2026-01-02") },
      { userId: u.user.id, songId: "1", playedAt: new Date("2026-01-03") },
    ]);
    const res = await api().get("/api/me/history").set(auth(u.token));
    expect(res.status).toBe(200);
    expect(res.body.map((s: { id: string }) => s.id)).toEqual(["1", "2"]);
    expect(res.body[0].lastPlayedAt).toBe("2026-01-03T00:00:00.000Z");
  });

  it("honours and validates limit", async () => {
    const u = await registerUser();
    for (const id of ["1", "2", "3"]) await api().post(`/api/songs/${id}/play`).set(auth(u.token));
    expect((await api().get("/api/me/history?limit=2").set(auth(u.token))).body).toHaveLength(2);
    expect((await api().get("/api/me/history?limit=0").set(auth(u.token))).status).toBe(400);
  });
});

describe("GET /api/me/stats", () => {
  it("is empty for a new user", async () => {
    const u = await registerUser();
    const res = await api().get("/api/me/stats").set(auth(u.token));
    expect(res.body).toEqual({ likedCount: 0, playCount: 0, minutesListened: 0, playlistCount: 0, topGenres: [], topArtists: [] });
  });

  it("aggregates likes, plays, listening time and top genres/artists", async () => {
    const u = await registerUser();
    await api().put("/api/me/likes/1").set(auth(u.token)); // Electronic, Neon Pulse
    await api().post("/api/songs/6/play").set(auth(u.token)); // Electronic, Neon Pulse, 289s
    await api().post("/api/songs/6/play").set(auth(u.token));
    await api().post("/api/songs/4/play").set(auth(u.token)); // Lo-fi, 312s
    await api().post("/api/playlists").set(auth(u.token)).send({ name: "Mine" });

    const res = await api().get("/api/me/stats").set(auth(u.token));
    expect(res.body).toMatchObject({ likedCount: 1, playCount: 3, playlistCount: 1, minutesListened: Math.round((289 * 2 + 312) / 60) });
    expect(res.body.topGenres[0]).toEqual({ genre: "Electronic", count: 4 });
    expect(res.body.topArtists[0]).toMatchObject({ artistId: "a1", name: "Neon Pulse" });
  });
});

describe("GET /api/recommendations", () => {
  it("anonymous users get popular songs with reasons", async () => {
    const res = await api().get("/api/recommendations");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(8);
    expect(res.body[0]).toMatchObject({ id: "18", reason: expect.any(String) });
  });

  it("signed-in users get personalised picks excluding liked songs", async () => {
    const u = await registerUser();
    await api().put("/api/me/likes/2").set(auth(u.token)); // Luna Wave / Ambient
    const res = await api().get("/api/recommendations?limit=3").set(auth(u.token));
    expect(res.body).toHaveLength(3);
    const ids = res.body.map((s: { id: string }) => s.id);
    expect(ids).not.toContain("2");
    expect(res.body[0].artist).toBe("Luna Wave");
    expect(res.body[0].reason).toBe("Because you like Luna Wave");
  });

  it("validates limit", async () => {
    expect((await api().get("/api/recommendations?limit=500")).status).toBe(400);
  });
});
