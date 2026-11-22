import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, onUnauthorized, request, tokenStore } from "@/lib/api";

const jsonResponse = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("api client", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    tokenStore.set(null);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("builds URLs with query strings and skips empty params", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { items: [], total: 0, page: 1, limit: 10 }));
    await api.songs.list({ q: "neon pulse", genre: "", limit: 10 });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/songs?q=neon+pulse&limit=10");
  });

  it("sends the bearer token and JSON body", async () => {
    tokenStore.set("tok123");
    fetchMock.mockResolvedValue(jsonResponse(201, { id: "pl_1" }));
    await api.playlists.create({ name: "Mix" });
    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer tok123");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ name: "Mix" });
  });

  it("encodes path params", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    await api.moods.get("a/b");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/moods/a%2Fb");
  });

  it("returns undefined for 204", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(api.me.unlike("1")).resolves.toBeUndefined();
  });

  it("throws ApiError with the server message", async () => {
    fetchMock.mockResolvedValue(jsonResponse(409, { error: "Email is already registered" }));
    const err = (await request("POST", "/auth/register", { body: {} }).catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(409);
    expect(err.message).toBe("Email is already registered");
  });

  it("maps network failures to status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const err = (await api.stats().catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(0);
  });

  it("notifies listeners when an authenticated request gets 401", async () => {
    tokenStore.set("expired");
    const listener = vi.fn();
    const off = onUnauthorized(listener);
    fetchMock.mockResolvedValue(jsonResponse(401, { error: "Token is invalid or expired" }));
    await api.auth.me().catch(() => undefined);
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });

  it("does not fire the 401 listener for anonymous requests (e.g. bad login)", async () => {
    const listener = vi.fn();
    const off = onUnauthorized(listener);
    fetchMock.mockResolvedValue(jsonResponse(401, { error: "Invalid email or password" }));
    await api.auth.login({ email: "a@b.co", password: "x" }).catch(() => undefined);
    expect(listener).not.toHaveBeenCalled();
    off();
  });
});
