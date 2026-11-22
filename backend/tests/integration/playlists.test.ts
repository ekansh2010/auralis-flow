import { beforeEach, describe, expect, it } from "vitest";
import { api, auth, registerAdmin, registerUser, seedCatalog } from "../helpers";

beforeEach(seedCatalog);

describe("listing and reading playlists", () => {
  it("anonymous users see editorial playlists only", async () => {
    const res = await api().get("/api/playlists");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    expect(res.body.every((p: { editorial: boolean }) => p.editorial)).toBe(true);
    expect(res.body[0]).toMatchObject({ songCount: expect.any(Number), type: "auto" });
  });

  it("signed-in users also see their own playlists, but not other people's", async () => {
    const a = await registerUser();
    const b = await registerUser();
    await api().post("/api/playlists").set(auth(a.token)).send({ name: "A's mix" });
    await api().post("/api/playlists").set(auth(b.token)).send({ name: "B's mix" });

    const all = await api().get("/api/playlists").set(auth(a.token));
    expect(all.body.map((p: { name: string }) => p.name)).toContain("A's mix");
    expect(all.body.map((p: { name: string }) => p.name)).not.toContain("B's mix");

    const mine = await api().get("/api/playlists?scope=mine").set(auth(a.token));
    expect(mine.body).toHaveLength(1);
    const editorial = await api().get("/api/playlists?scope=editorial").set(auth(a.token));
    expect(editorial.body).toHaveLength(5);
  });

  it("scope=mine requires auth; bad scope is 400", async () => {
    expect((await api().get("/api/playlists?scope=mine")).status).toBe(401);
    expect((await api().get("/api/playlists?scope=weird")).status).toBe(400);
  });

  it("returns a playlist with its songs in order", async () => {
    const res = await api().get("/api/playlists/p1");
    expect(res.status).toBe(200);
    expect(res.body.songs.map((s: { id: string }) => s.id)).toEqual(["1", "4", "6", "8", "14", "16"]);
    expect(res.body.songs[0].artist).toBe("Neon Pulse");
  });

  it("hides private playlists from others with 404, but shows public ones", async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const priv = await api().post("/api/playlists").set(auth(owner.token)).send({ name: "Secret" });
    const pub = await api().post("/api/playlists").set(auth(owner.token)).send({ name: "Shared", isPublic: true });
    expect((await api().get(`/api/playlists/${priv.body.id}`).set(auth(other.token))).status).toBe(404);
    expect((await api().get(`/api/playlists/${priv.body.id}`)).status).toBe(404);
    expect((await api().get(`/api/playlists/${priv.body.id}`).set(auth(owner.token))).status).toBe(200);
    expect((await api().get(`/api/playlists/${pub.body.id}`)).status).toBe(200);
    expect((await api().get("/api/playlists/nope")).status).toBe(404);
  });
});

describe("creating and editing playlists", () => {
  it("creates a playlist with a generated cover and de-duplicated songs", async () => {
    const u = await registerUser();
    const res = await api()
      .post("/api/playlists")
      .set(auth(u.token))
      .send({ name: "Road Trip", description: "Long drives", songIds: ["3", "3", "10"] });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: "Road Trip", ownerId: u.user.id, type: "manual", editorial: false, isPublic: false, songIds: ["3", "10"] });
    expect(res.body.coverGradient).toMatch(/^linear-gradient/);
  });

  it("validates input", async () => {
    const u = await registerUser();
    expect((await api().post("/api/playlists").send({ name: "x" })).status).toBe(401);
    expect((await api().post("/api/playlists").set(auth(u.token)).send({ name: "" })).status).toBe(400);
    expect((await api().post("/api/playlists").set(auth(u.token)).send({ name: "x", songIds: ["nope"] })).status).toBe(400);
    expect((await api().post("/api/playlists").set(auth(u.token)).send({ name: "x", ownerId: "someone" })).status).toBe(400);
  });

  it("only admins may create editorial playlists", async () => {
    const u = await registerUser();
    expect((await api().post("/api/playlists").set(auth(u.token)).send({ name: "Ed", editorial: true })).status).toBe(403);
    const admin = await registerAdmin();
    const res = await api().post("/api/playlists").set(auth(admin.token)).send({ name: "Ed", editorial: true, type: "mood", mood: "calm" });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ editorial: true, ownerId: null, isPublic: true, type: "mood", mood: "calm" });
  });

  it("owner can update, add/remove songs and delete", async () => {
    const u = await registerUser();
    const { body: pl } = await api().post("/api/playlists").set(auth(u.token)).send({ name: "Mix" });

    const upd = await api().patch(`/api/playlists/${pl.id}`).set(auth(u.token)).send({ name: "Mix 2", isPublic: true });
    expect(upd.body).toMatchObject({ name: "Mix 2", isPublic: true });

    const add = await api().post(`/api/playlists/${pl.id}/songs`).set(auth(u.token)).send({ songId: "5" });
    expect(add.status).toBe(200);
    expect(add.body.songIds).toEqual(["5"]);
    const again = await api().post(`/api/playlists/${pl.id}/songs`).set(auth(u.token)).send({ songId: "5" });
    expect(again.body.songIds).toEqual(["5"]); // idempotent

    expect((await api().post(`/api/playlists/${pl.id}/songs`).set(auth(u.token)).send({ songId: "ghost" })).status).toBe(404);

    const rm = await api().delete(`/api/playlists/${pl.id}/songs/5`).set(auth(u.token));
    expect(rm.body.songIds).toEqual([]);
    expect((await api().delete(`/api/playlists/${pl.id}/songs/5`).set(auth(u.token))).status).toBe(404);

    const reorder = await api().patch(`/api/playlists/${pl.id}`).set(auth(u.token)).send({ songIds: ["2", "1"] });
    expect(reorder.body.songIds).toEqual(["2", "1"]);

    expect((await api().delete(`/api/playlists/${pl.id}`).set(auth(u.token))).status).toBe(204);
    expect((await api().get(`/api/playlists/${pl.id}`).set(auth(u.token))).status).toBe(404);
  });

  it("other users cannot modify someone else's public playlist (403) and nobody but admins edit editorial ones", async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const { body: pl } = await api().post("/api/playlists").set(auth(owner.token)).send({ name: "Pub", isPublic: true });
    expect((await api().patch(`/api/playlists/${pl.id}`).set(auth(other.token)).send({ name: "hacked" })).status).toBe(403);
    expect((await api().delete(`/api/playlists/${pl.id}`).set(auth(other.token))).status).toBe(403);
    expect((await api().post(`/api/playlists/${pl.id}/songs`).set(auth(other.token)).send({ songId: "1" })).status).toBe(403);

    expect((await api().patch("/api/playlists/p1").set(auth(other.token)).send({ name: "x" })).status).toBe(403);
    const admin = await registerAdmin();
    expect((await api().patch("/api/playlists/p1").set(auth(admin.token)).send({ name: "Late Night Coding II" })).status).toBe(200);
    expect((await api().patch(`/api/playlists/${pl.id}`).set(auth(admin.token)).send({ name: "moderated" })).status).toBe(200);
  });

  it("rejects empty updates", async () => {
    const u = await registerUser();
    const { body: pl } = await api().post("/api/playlists").set(auth(u.token)).send({ name: "Mix" });
    expect((await api().patch(`/api/playlists/${pl.id}`).set(auth(u.token)).send({})).status).toBe(400);
  });
});
