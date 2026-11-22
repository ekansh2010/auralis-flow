import { beforeEach, describe, expect, it } from "vitest";
import { api, auth, registerAdmin, registerUser, seedCatalog } from "../helpers";
import { Like, Playlist, User } from "../../src/models";

beforeEach(seedCatalog);

describe("admin access control", () => {
  it("401 anonymous and 403 for regular users on every admin route", async () => {
    const u = await registerUser();
    for (const [method, path] of [
      ["get", "/api/admin/overview"],
      ["get", "/api/admin/users"],
      ["patch", "/api/admin/users/x/role"],
      ["delete", "/api/admin/users/x"],
    ] as const) {
      expect((await api()[method](path)).status).toBe(401);
      expect((await api()[method](path).set(auth(u.token)).send({ role: "admin" })).status).toBe(403);
    }
  });
});

describe("admin endpoints", () => {
  it("overview counts everything", async () => {
    const admin = await registerAdmin();
    await registerUser();
    const res = await api().get("/api/admin/overview").set(auth(admin.token));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ users: 2, admins: 1, songs: 18, artists: 8, moods: 5, playlists: 5 });
  });

  it("lists and searches users without leaking password hashes", async () => {
    const admin = await registerAdmin();
    await registerUser({ username: "findme", email: "findme@aurolis.test" });
    const all = await api().get("/api/admin/users").set(auth(admin.token));
    expect(all.body.total).toBe(2);
    expect(JSON.stringify(all.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    const found = await api().get("/api/admin/users?q=FINDME").set(auth(admin.token));
    expect(found.body.items).toHaveLength(1);
    const literal = await api().get(`/api/admin/users?q=${encodeURIComponent("(.*")}`).set(auth(admin.token));
    expect(literal.status).toBe(200);
    expect(literal.body.total).toBe(0);
  });

  it("promotes and demotes users; the change is effective immediately", async () => {
    const admin = await registerAdmin();
    const u = await registerUser();
    const promote = await api().patch(`/api/admin/users/${u.user.id}/role`).set(auth(admin.token)).send({ role: "admin" });
    expect(promote.body.role).toBe("admin");
    expect((await api().get("/api/admin/overview").set(auth(u.token))).status).toBe(200);

    const demote = await api().patch(`/api/admin/users/${u.user.id}/role`).set(auth(admin.token)).send({ role: "user" });
    expect(demote.body.role).toBe("user");
    expect((await api().get("/api/admin/overview").set(auth(u.token))).status).toBe(403);
  });

  it("guards against self-demotion, invalid roles and unknown users", async () => {
    const admin = await registerAdmin();
    expect((await api().patch(`/api/admin/users/${admin.user.id}/role`).set(auth(admin.token)).send({ role: "user" })).status).toBe(400);
    expect((await api().patch(`/api/admin/users/nope/role`).set(auth(admin.token)).send({ role: "user" })).status).toBe(404);
    const u = await registerUser();
    expect((await api().patch(`/api/admin/users/${u.user.id}/role`).set(auth(admin.token)).send({ role: "god" })).status).toBe(400);
  });

  it("deletes a user and their data; cannot delete self", async () => {
    const admin = await registerAdmin();
    const u = await registerUser();
    await api().put("/api/me/likes/1").set(auth(u.token));
    await api().post("/api/playlists").set(auth(u.token)).send({ name: "Gone" });

    expect((await api().delete(`/api/admin/users/${admin.user.id}`).set(auth(admin.token))).status).toBe(400);
    expect((await api().delete(`/api/admin/users/${u.user.id}`).set(auth(admin.token))).status).toBe(204);
    expect(await User.exists({ id: u.user.id })).toBeNull();
    expect(await Like.countDocuments({ userId: u.user.id })).toBe(0);
    expect(await Playlist.countDocuments({ ownerId: u.user.id })).toBe(0);
    expect((await api().get("/api/auth/me").set(auth(u.token))).status).toBe(401);
    expect((await api().delete(`/api/admin/users/${u.user.id}`).set(auth(admin.token))).status).toBe(404);
  });
});
