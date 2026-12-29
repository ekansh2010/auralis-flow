import { beforeEach, describe, expect, it } from "vitest";
import { api, auth, GRADIENT, registerAdmin, registerUser, seedCatalog } from "../helpers";
import { Song } from "../../src/models";

beforeEach(seedCatalog);

describe("artists", () => {
  it("lists artists by monthly listeners with song counts", async () => {
    const res = await api().get("/api/artists");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(8);
    expect(res.body[0]).toMatchObject({ id: "a1", name: "Neon Pulse", songCount: 3 });
  });

  it("returns an artist with their songs", async () => {
    const res = await api().get("/api/artists/a2");
    expect(res.status).toBe(200);
    expect(res.body.songs.map((s: { id: string }) => s.id).sort()).toEqual(["17", "2", "9"]);
    expect((await api().get("/api/artists/zzz")).status).toBe(404);
  });

  it("admin CRUD with guards", async () => {
    const admin = await registerAdmin();
    const u = await registerUser();
    const body = { name: "Night Owl", genre: "House", avatarGradient: GRADIENT };
    expect((await api().post("/api/artists").set(auth(u.token)).send(body)).status).toBe(403);

    const created = await api().post("/api/artists").set(auth(admin.token)).send(body);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: "Night Owl", monthlyListeners: 0, songCount: 0 });

    const dupName = await api().post("/api/artists").set(auth(admin.token)).send({ ...body, name: "night owl" });
    expect(dupName.status).toBe(409);

    const updated = await api().patch(`/api/artists/${created.body.id}`).set(auth(admin.token)).send({ monthlyListeners: 42 });
    expect(updated.body.monthlyListeners).toBe(42);
    const renamed = await api().patch(`/api/artists/${created.body.id}`).set(auth(admin.token)).send({ name: "Night Owls" });
    expect(renamed.body).toMatchObject({ name: "Night Owls", monthlyListeners: 42 });

    expect((await api().delete(`/api/artists/${created.body.id}`).set(auth(admin.token))).status).toBe(204);
    expect((await api().delete(`/api/artists/${created.body.id}`).set(auth(admin.token))).status).toBe(404);
  });

  it("refuses to delete an artist that still has songs", async () => {
    const admin = await registerAdmin();
    expect((await api().delete("/api/artists/a1").set(auth(admin.token))).status).toBe(409);
  });
});

describe("moods", () => {
  it("lists moods in display order with song counts", async () => {
    const res = await api().get("/api/moods");
    expect(res.status).toBe(200);
    expect(res.body.map((m: { id: string }) => m.id)).toEqual(["happy", "focus", "calm", "energetic", "nostalgic"]);
    const happy = res.body[0];
    expect(happy.songCount).toBe(await Song.countDocuments({ moods: "happy" }));
  });

  it("returns a mood with its songs", async () => {
    const res = await api().get("/api/moods/energetic");
    expect(res.status).toBe(200);
    expect(res.body.songs.length).toBe(res.body.songCount);
    expect(res.body.songs.every((s: { moods: string[] }) => s.moods.includes("energetic"))).toBe(true);
    expect((await api().get("/api/moods/sleepy")).status).toBe(404);
  });

  it("admin CRUD; deleting a mood untags songs", async () => {
    const admin = await registerAdmin();
    const created = await api()
      .post("/api/moods")
      .set(auth(admin.token))
      .send({ id: "dreamy", name: "Dreamy", emoji: "☁️", gradient: GRADIENT });
    expect(created.status).toBe(201);
    expect((await api().post("/api/moods").set(auth(admin.token)).send({ id: "dreamy", name: "X", emoji: "x", gradient: GRADIENT })).status).toBe(409);
    expect((await api().post("/api/moods").set(auth(admin.token)).send({ id: "bad id!", name: "X", emoji: "x", gradient: GRADIENT })).status).toBe(400);

    const updated = await api().patch("/api/moods/happy").set(auth(admin.token)).send({ description: "Sunny" });
    expect(updated.body).toMatchObject({ description: "Sunny", songCount: expect.any(Number) });
    const reordered = await api().patch("/api/moods/happy").set(auth(admin.token)).send({ order: 7 });
    expect(reordered.status).toBe(200);
    expect(reordered.body.description).toBe("Sunny");

    expect((await api().delete("/api/moods/happy").set(auth(admin.token))).status).toBe(204);
    expect(await Song.countDocuments({ moods: "happy" })).toBe(0);
    expect((await api().delete("/api/moods/happy").set(auth(admin.token))).status).toBe(404);
  });
});

describe("GET /api/stats", () => {
  it("summarises the catalogue", async () => {
    const res = await api().get("/api/stats");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ songCount: 18, artistCount: 8, moodCount: 5 });
    expect(res.body.totalPlays).toBeGreaterThan(0);
    expect(res.body.totalDurationSeconds).toBeGreaterThan(3600);
    expect(res.body.genres[0]).toEqual({ genre: expect.any(String), count: expect.any(Number) });
  });

  it("works on an empty catalogue", async () => {
    await Song.deleteMany({});
    const res = await api().get("/api/stats");
    expect(res.body).toMatchObject({ songCount: 0, totalPlays: 0, genres: [] });
  });
});
