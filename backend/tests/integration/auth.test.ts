import { describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import { api, auth, registerUser } from "../helpers";
import { User } from "../../src/models";

describe("POST /api/auth/register", () => {
  it("creates a user, hashes the password and returns a token", async () => {
    const res = await api().post("/api/auth/register").send({ username: "nova", email: "Nova@Example.com", password: "Starlight9" });
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ username: "nova", email: "nova@example.com", role: "user", theme: "neon-noir" });
    expect(res.body.user.passwordHash).toBeUndefined();

    const stored = await User.findOne({ email: "nova@example.com" }).lean();
    expect(stored!.passwordHash).not.toBe("Starlight9");
    expect(stored!.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it("ignores attempts to self-assign a role", async () => {
    const res = await api().post("/api/auth/register").send({ username: "sneaky", email: "s@x.io", password: "Password1", role: "admin" });
    expect(res.status).toBe(400); // strict schema rejects unknown keys
  });

  it("rejects duplicate emails (case-insensitive) with 409", async () => {
    await registerUser({ email: "dup@aurolis.test" });
    const res = await api().post("/api/auth/register").send({ username: "other", email: "DUP@aurolis.test", password: "Password1" });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/email/i);
  });

  it("rejects duplicate usernames (case-insensitive) with 409", async () => {
    await registerUser({ username: "Echo" });
    const res = await api().post("/api/auth/register").send({ username: "echo", email: "new@aurolis.test", password: "Password1" });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/username/i);
  });

  it.each([
    [{ username: "ab", email: "a@b.co", password: "Password1" }, /username/i],
    [{ username: "valid", email: "nope", password: "Password1" }, /email/i],
    [{ username: "valid", email: "a@b.co", password: "short1" }, /8 characters/],
    [{ username: "valid", email: "a@b.co", password: "lettersonly" }, /letter and one number/],
    [{ username: "bad name!", email: "a@b.co", password: "Password1" }, /username/i],
  ])("validates input %#", async (body, message) => {
    const res = await api().post("/api/auth/register").send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(message);
    expect(res.body.details).toEqual(expect.any(Array));
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with correct credentials (email case-insensitive)", async () => {
    const u = await registerUser({ email: "login@aurolis.test" });
    const res = await api().post("/api/auth/login").send({ email: "LOGIN@aurolis.test", password: u.password });
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(u.user.id);
  });

  it("returns the same 401 for wrong password and unknown email", async () => {
    const u = await registerUser();
    const wrong = await api().post("/api/auth/login").send({ email: u.user.email, password: "Wrong1234" });
    const unknown = await api().post("/api/auth/login").send({ email: "ghost@aurolis.test", password: "Wrong1234" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error).toBe(unknown.body.error);
  });

  it("requires a password", async () => {
    const res = await api().post("/api/auth/login").send({ email: "a@b.co" });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/auth/me", () => {
  it("returns the current user", async () => {
    const u = await registerUser();
    const res = await api().get("/api/auth/me").set(auth(u.token));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: u.user.id, email: u.user.email });
  });

  it("401 without a token", async () => {
    const res = await api().get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/missing/i);
  });

  it("401 for a malformed / tampered / expired token", async () => {
    const u = await registerUser();
    expect((await api().get("/api/auth/me").set("Authorization", "Bearer not-a-jwt")).status).toBe(401);
    expect((await api().get("/api/auth/me").set("Authorization", `Bearer ${u.token}x`)).status).toBe(401);
    const forged = jwt.sign({ tv: 0 }, "some-other-secret", { subject: u.user.id });
    expect((await api().get("/api/auth/me").set(auth(forged))).status).toBe(401);
    const expired = jwt.sign({ tv: 0 }, process.env.JWT_SECRET!, { subject: u.user.id, expiresIn: -10 });
    expect((await api().get("/api/auth/me").set(auth(expired))).status).toBe(401);
    expect((await api().get("/api/auth/me").set("Authorization", `Basic ${u.token}`)).status).toBe(401);
  });

  it("401 once the user is deleted", async () => {
    const u = await registerUser();
    await User.deleteOne({ id: u.user.id });
    expect((await api().get("/api/auth/me").set(auth(u.token))).status).toBe(401);
  });

  it("reads the role from the database, not the token", async () => {
    const u = await registerUser();
    await User.updateOne({ id: u.user.id }, { role: "admin" });
    const res = await api().get("/api/admin/overview").set(auth(u.token));
    expect(res.status).toBe(200);
  });
});

describe("PATCH /api/auth/me", () => {
  it("updates theme and username", async () => {
    const u = await registerUser();
    const res = await api().patch("/api/auth/me").set(auth(u.token)).send({ theme: "aurora", username: "renamed" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ theme: "aurora", username: "renamed" });
  });

  it("rejects unknown themes, empty bodies and taken usernames", async () => {
    const u = await registerUser();
    await registerUser({ username: "taken" });
    expect((await api().patch("/api/auth/me").set(auth(u.token)).send({ theme: "rainbow" })).status).toBe(400);
    expect((await api().patch("/api/auth/me").set(auth(u.token)).send({})).status).toBe(400);
    expect((await api().patch("/api/auth/me").set(auth(u.token)).send({ username: "TAKEN" })).status).toBe(409);
  });

  it("allows changing only the case of your own username", async () => {
    const u = await registerUser({ username: "casey" });
    const res = await api().patch("/api/auth/me").set(auth(u.token)).send({ username: "Casey" });
    expect(res.status).toBe(200);
    expect(res.body.username).toBe("Casey");
  });
});

describe("password change and session revocation", () => {
  it("changes the password, revokes old tokens and returns a new one", async () => {
    const u = await registerUser();
    const res = await api()
      .post("/api/auth/change-password")
      .set(auth(u.token))
      .send({ currentPassword: u.password, newPassword: "BrandNew99" });
    expect(res.status).toBe(200);
    expect((await api().get("/api/auth/me").set(auth(u.token))).status).toBe(401);
    expect((await api().get("/api/auth/me").set(auth(res.body.token))).status).toBe(200);
    expect((await api().post("/api/auth/login").send({ email: u.user.email, password: "BrandNew99" })).status).toBe(200);
  });

  it("rejects a wrong current password and an unchanged password", async () => {
    const u = await registerUser();
    const wrong = await api().post("/api/auth/change-password").set(auth(u.token)).send({ currentPassword: "Nope12345", newPassword: "BrandNew99" });
    // 400 (not 401) so the client keeps the still-valid session instead of signing out.
    expect(wrong.status).toBe(400);
    expect(wrong.body.error).toMatch(/current password is incorrect/i);
    expect((await api().get("/api/auth/me").set(auth(u.token))).status).toBe(200);
    const same = await api().post("/api/auth/change-password").set(auth(u.token)).send({ currentPassword: u.password, newPassword: u.password });
    expect(same.status).toBe(400);
  });

  it("logout-all invalidates every token", async () => {
    const u = await registerUser();
    expect((await api().post("/api/auth/logout-all").set(auth(u.token))).status).toBe(204);
    expect((await api().get("/api/auth/me").set(auth(u.token))).status).toBe(401);
  });
});

describe("DELETE /api/auth/me", () => {
  it("deletes the account", async () => {
    const u = await registerUser();
    expect((await api().delete("/api/auth/me").set(auth(u.token))).status).toBe(204);
    expect(await User.exists({ id: u.user.id })).toBeNull();
  });

  it("refuses to delete the last admin", async () => {
    const u = await registerUser();
    await User.updateOne({ id: u.user.id }, { role: "admin" });
    expect((await api().delete("/api/auth/me").set(auth(u.token))).status).toBe(409);
  });
});
