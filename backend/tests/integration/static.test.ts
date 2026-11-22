import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import request from "supertest";
import { createApp } from "../../src/app";

let dir: string;

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "aurolis-static-"));
  fs.writeFileSync(path.join(dir, "index.html"), "<!doctype html><title>Aurolis SPA</title>");
  fs.writeFileSync(path.join(dir, "robots.txt"), "User-agent: *");
});

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("single-server SPA hosting", () => {
  it("serves index.html for the root and client-side routes", async () => {
    const app = createApp({ staticDir: dir, autoConnect: false });
    for (const p of ["/", "/library", "/profile/deep/link"]) {
      const res = await request(app).get(p);
      expect(res.status, p).toBe(200);
      expect(res.text).toContain("Aurolis SPA");
    }
  });

  it("serves static assets and keeps API 404s as JSON", async () => {
    const app = createApp({ staticDir: dir, autoConnect: false });
    expect((await request(app).get("/robots.txt")).text).toContain("User-agent");
    const api = await request(app).get("/api/nope");
    expect(api.status).toBe(404);
    expect(api.body.error).toMatch(/not found/i);
  });
});
