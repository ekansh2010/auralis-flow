import { describe, expect, it } from "vitest";
import { DEV_JWT_SECRET, loadEnv } from "../../src/config/env";

const STRONG = "a".repeat(48);

describe("loadEnv", () => {
  it("applies development defaults", () => {
    const env = loadEnv({ NODE_ENV: "development" });
    expect(env).toMatchObject({ PORT: 5000, SEED_DEMO_DATA: true, RATE_LIMIT_ENABLED: true, LOG_LEVEL: "info", JWT_SECRET: DEV_JWT_SECRET });
  });

  it("disables rate limiting and logging under test by default", () => {
    expect(loadEnv({ NODE_ENV: "test" })).toMatchObject({ RATE_LIMIT_ENABLED: false, LOG_LEVEL: "silent" });
  });

  it("parses boolean flags", () => {
    expect(loadEnv({ NODE_ENV: "development", SEED_DEMO_DATA: "false" }).SEED_DEMO_DATA).toBe(false);
    expect(loadEnv({ NODE_ENV: "development", SEED_DEMO_DATA: "YES" }).SEED_DEMO_DATA).toBe(true);
  });

  it("defaults demo seeding off in production", () => {
    const env = loadEnv({ NODE_ENV: "production", MONGODB_URI: "mongodb://x/y", JWT_SECRET: STRONG });
    expect(env.SEED_DEMO_DATA).toBe(false);
  });

  it("fails fast in production without MONGODB_URI", () => {
    expect(() => loadEnv({ NODE_ENV: "production", JWT_SECRET: STRONG })).toThrow(/MONGODB_URI/);
  });

  it.each([undefined, DEV_JWT_SECRET, "short-secret"])("fails fast in production with weak JWT_SECRET %#", (secret) => {
    expect(() => loadEnv({ NODE_ENV: "production", MONGODB_URI: "mongodb://x/y", JWT_SECRET: secret })).toThrow(/JWT_SECRET/);
  });

  it("rejects invalid values", () => {
    expect(() => loadEnv({ NODE_ENV: "staging" })).toThrow(/Invalid environment/);
    expect(() => loadEnv({ PORT: "abc" })).toThrow(/PORT/);
    expect(() => loadEnv({ ADMIN_PASSWORD: "short" })).toThrow(/ADMIN_PASSWORD/);
    expect(() => loadEnv({ FRONTEND_URL: "not a url" })).toThrow(/FRONTEND_URL/);
  });
});
