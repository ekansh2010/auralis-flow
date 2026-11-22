import { describe, expect, it } from "vitest";
import { api } from "../helpers";

describe("app infrastructure", () => {
  it("GET /api/health reports a connected database", async () => {
    const res = await api().get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", db: "connected" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("GET /health is an alias", async () => {
    const res = await api().get("/health");
    expect(res.status).toBe(200);
  });

  it("returns JSON 404 for unknown API routes", async () => {
    const res = await api().get("/api/does-not-exist?path=does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Route GET /api/does-not-exist not found" });
  });

  it("rejects malformed JSON with 400", async () => {
    const res = await api().post("/api/auth/login").set("Content-Type", "application/json").send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Malformed JSON body" });
  });

  it("rejects bodies over the size limit with 413", async () => {
    const res = await api()
      .post("/api/auth/login")
      .send({ email: "a@b.co", password: "x".repeat(200_000) });
    expect(res.status).toBe(413);
  });

  it("sets security headers and hides the framework", async () => {
    const res = await api().get("/api/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("allows CORS from any origin outside production", async () => {
    const res = await api().get("/api/health").set("Origin", "http://localhost:8080");
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:8080");
  });
});
