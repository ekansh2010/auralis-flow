import { beforeEach, describe, expect, it } from "vitest";
import { api, auth, GRADIENT, registerAdmin, registerUser, seedCatalog } from "../helpers";
import { Like, Play, Playlist, Song } from "../../src/models";

beforeEach(seedCatalog);

describe("GET /api/songs", () => {
  it("lists songs with artist names, most popular first", async () => {
    const res = await api().get("/api/songs");
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(18);
    expect(res.body.items).toHaveLength(18);
    expect(res.body.items[0]).toMatchObject({ id: "18", title: "Voltage", artist: "Neon Pulse", artistId: "a1" });
    const plays = res.body.items.map((s: { plays: number }) => s.plays);
    expect(plays).toEqual([...plays].sort((a, b) => b - a));
  });

  it("filters by genre (case-insensitive), mood and artist", async () => {
    const genre = await api().get("/api/songs?genre=electronic");
    expect(genre.body.items.every((s: { genre: string }) => s.genre === "Electronic")).toBe(true);
    expect(genre.body.total).toBe(3);

    const mood = await api().get("/api/songs?mood=focus");
    expect(mood.body.items.every((s: { moods: string[] }) => s.moods.includes("focus"))).toBe(true);

    const artist = await api().get("/api/songs?artistId=a2");
    expect(artist.body.total).toBe(3);
  });

  it("searches title, album, genre and artist name", async () => {
    expect((await api().get("/api/songs?q=solar")).body.items.map((s: { id: string }) => s.id)).toContain("3");
    expect((await api().get("/api/songs?q=luna wave")).body.total).toBe(3);
    expect((await api().get("/api/songs?q=Memory Leak")).body.total).toBe(2);
  });

  it("treats regex metacharacters in search literally", async () => {
    const res = await api().get(`/api/songs?q=${encodeURIComponent(".*(")}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it("paginates and sorts", async () => {
    const page = await api().get("/api/songs?limit=5&page=2&sort=title");
    expect(page.body.items).toHaveLength(5);
    expect(page.body.page).toBe(2);
    const titles = (await api().get("/api/songs?sort=title")).body.items.map((s: { title: string }) => s.title);
    expect(titles).toEqual([...titles].sort((a: string, b: string) => a.localeCompare(b)));
  });

  it("rejects invalid query params", async () => {
    expect((await api().get("/api/songs?limit=0")).status).toBe(400);
    expect((await api().get("/api/songs?limit=1000")).status).toBe(400);
    expect((await api().get("/api/songs?sort=random")).status).toBe(400);
  });
});

describe("GET /api/songs/:id", () => {
  it("returns one song", async () => {
    const res = await api().get("/api/songs/4");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Deep Forest", artist: "Moss Theory" });
  });

  it("404s for an unknown song", async () => {
    expect((await api().get("/api/songs/nope")).status).toBe(404);
  });
});

describe("POST /api/songs/:id/play", () => {
  it("increments plays anonymously without recording history", async () => {
    const before = (await Song.findOne({ id: "4" }).lean())!.plays;
    const res = await api().post("/api/songs/4/play");
    expect(res.status).toBe(201);
    expect(res.body.plays).toBe(before + 1);
    expect(await Play.countDocuments()).toBe(0);
  });

  it("records history for signed-in users", async () => {
    const u = await registerUser();
    await api().post("/api/songs/4/play").set(auth(u.token));
    expect(await Play.countDocuments({ userId: u.user.id, songId: "4" })).toBe(1);
  });

  it("404s for unknown songs", async () => {
    expect((await api().post("/api/songs/missing/play")).status).toBe(404);
  });
});

describe("admin song management", () => {
  const newSong = { title: "New Dawn", artistId: "a1", album: "Fresh", duration: 200, coverGradient: GRADIENT, genre: "Electronic", moods: ["happy"], year: 2025 };

  it("401 anonymous, 403 for regular users", async () => {
    expect((await api().post("/api/songs").send(newSong)).status).toBe(401);
    const u = await registerUser();
    expect((await api().post("/api/songs").set(auth(u.token)).send(newSong)).status).toBe(403);
    expect((await api().patch("/api/songs/1").set(auth(u.token)).send({ title: "x" })).status).toBe(403);
    expect((await api().delete("/api/songs/1").set(auth(u.token))).status).toBe(403);
  });

  it("creates, updates and deletes a song", async () => {
    const admin = await registerAdmin();
    const created = await api().post("/api/songs").set(auth(admin.token)).send(newSong);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ title: "New Dawn", artist: "Neon Pulse", plays: 0 });

    const updated = await api().patch(`/api/songs/${created.body.id}`).set(auth(admin.token)).send({ title: "Newer Dawn", plays: 5 });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ title: "Newer Dawn", plays: 5 });

    expect((await api().delete(`/api/songs/${created.body.id}`).set(auth(admin.token))).status).toBe(204);
    expect((await api().get(`/api/songs/${created.body.id}`)).status).toBe(404);
  });

  it("a partial update leaves every other field as stored", async () => {
    const admin = await registerAdmin();
    const created = await api().post("/api/songs").set(auth(admin.token)).send(newSong);
    const updated = await api().patch(`/api/songs/${created.body.id}`).set(auth(admin.token)).send({ title: "Renamed" });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ title: "Renamed", moods: ["happy"], album: "Fresh", duration: 200 });
  });

  it("validates song payloads", async () => {
    const admin = await registerAdmin();
    expect((await api().post("/api/songs").set(auth(admin.token)).send({ ...newSong, artistId: "ghost" })).status).toBe(400);
    expect((await api().post("/api/songs").set(auth(admin.token)).send({ ...newSong, duration: -1 })).status).toBe(400);
    expect((await api().post("/api/songs").set(auth(admin.token)).send({ ...newSong, coverGradient: "url(javascript:alert(1))" })).status).toBe(400);
    expect((await api().post("/api/songs").set(auth(admin.token)).send({ ...newSong, id: "1" })).status).toBe(409);
    expect((await api().patch("/api/songs/1").set(auth(admin.token)).send({})).status).toBe(400);
    expect((await api().patch("/api/songs/nope").set(auth(admin.token)).send({ title: "x" })).status).toBe(404);
    expect((await api().delete("/api/songs/nope").set(auth(admin.token))).status).toBe(404);
  });

  it("deleting a song removes it from playlists, likes and history", async () => {
    const admin = await registerAdmin();
    const u = await registerUser();
    await api().put("/api/me/likes/1").set(auth(u.token));
    await api().post("/api/songs/1/play").set(auth(u.token));
    expect((await api().delete("/api/songs/1").set(auth(admin.token))).status).toBe(204);
    expect(await Like.countDocuments({ songId: "1" })).toBe(0);
    expect(await Play.countDocuments({ songId: "1" })).toBe(0);
    expect(await Playlist.countDocuments({ songIds: "1" })).toBe(0);
  });
});
