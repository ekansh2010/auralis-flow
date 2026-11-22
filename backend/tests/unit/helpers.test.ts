import { describe, expect, it } from "vitest";
import { escapeRegex, generateId, gradientFor } from "../../src/utils/helpers";
import { HttpError } from "../../src/utils/httpError";
import { buildCorsOptions } from "../../src/app";
import { signToken, resolveUser } from "../../src/middleware/auth.middleware";
import jwt from "jsonwebtoken";

describe("escapeRegex", () => {
  it("escapes every metacharacter", () => {
    const raw = ".*+?^${}()|[]\\";
    expect(new RegExp(`^${escapeRegex(raw)}$`).test(raw)).toBe(true);
  });

  it("leaves plain text alone", () => {
    expect(escapeRegex("Neon Pulse")).toBe("Neon Pulse");
  });
});

describe("generateId", () => {
  it("is prefixed and unique", () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateId("pl")));
    expect(ids.size).toBe(100);
    for (const id of ids) expect(id).toMatch(/^pl_[0-9a-f]{24}$/);
  });
});

describe("gradientFor", () => {
  it("is deterministic and returns a CSS gradient", () => {
    expect(gradientFor("abc")).toBe(gradientFor("abc"));
    expect(gradientFor("abc")).toMatch(/^linear-gradient/);
  });
});

describe("HttpError", () => {
  it("carries status codes", () => {
    expect(HttpError.badRequest("x").status).toBe(400);
    expect(HttpError.unauthorized().status).toBe(401);
    expect(HttpError.forbidden().status).toBe(403);
    expect(HttpError.notFound().status).toBe(404);
    expect(HttpError.conflict("x").status).toBe(409);
  });
});

describe("buildCorsOptions", () => {
  it("is same-origin in production by default and open in development", () => {
    expect(buildCorsOptions(undefined, true).origin).toBe(false);
    expect(buildCorsOptions(undefined, false).origin).toBe(true);
  });

  it("parses an allow-list and wildcard", () => {
    expect(buildCorsOptions("https://a.com, https://b.com", true).origin).toEqual(["https://a.com", "https://b.com"]);
    expect(buildCorsOptions("*", true).origin).toBe(true);
  });
});

describe("signToken", () => {
  it("only embeds the user id and token version", () => {
    const token = signToken({ id: "u_1", tokenVersion: 3 });
    const decoded = jwt.decode(token) as jwt.JwtPayload;
    expect(decoded.sub).toBe("u_1");
    expect(decoded.tv).toBe(3);
    expect(decoded.role).toBeUndefined();
    expect(decoded.exp).toBeGreaterThan(decoded.iat!);
  });

  it("resolveUser rejects tokens signed with the 'none' algorithm", async () => {
    const unsigned = jwt.sign({ tv: 0 }, "", { algorithm: "none", subject: "u_1" });
    expect(await resolveUser(unsigned)).toBeNull();
  });
});
