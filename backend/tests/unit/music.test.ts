import { describe, expect, it, vi } from "vitest";
import itunesFixture from "../fixtures/itunes-search.json";
import jamendoFixture from "../fixtures/jamendo-tracks.json";
import { fetchJson, ProviderError, RateLimiter } from "../../src/music/http";
import { createItunesProvider, mapItunesResults, resizeItunesArtwork } from "../../src/music/providers/itunes";
import { ccLicenseName, createJamendoProvider, mapJamendoResults } from "../../src/music/providers/jamendo";
import { inferMoods, MOOD_DEFINITIONS } from "../../src/music/moods";
import { buildSyncPlan } from "../../src/services/musicSync.service";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const noSleep = () => Promise.resolve();

describe("iTunes mapper", () => {
  it("keeps only songs with a preview and normalises fields", () => {
    const tracks = mapItunesResults(itunesFixture.results);
    expect(tracks.map((t) => t.externalId)).toEqual(["1001", "1002"]);
    expect(tracks[0]).toMatchObject({
      source: "itunes",
      title: "Cafe Focus Lofi Beats",
      artistName: "Lofi Jazz Terrace",
      artistExternalId: "501",
      album: "Cafe Focus",
      durationSec: 203,
      genre: "Instrumental",
      year: 2024,
      previewOnly: true,
      audioUrl: "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview/1001.m4a",
      externalUrl: "https://music.apple.com/us/album/cafe-focus/9?i=1001",
      licenseName: null,
    });
    expect(tracks[0].artworkUrl).toMatch(/600x600bb\.jpg$/);
    expect(tracks[0].popularity).toBeGreaterThan(tracks[1].popularity);
  });

  it("resizes artwork URLs and tolerates missing ones", () => {
    expect(resizeItunesArtwork("https://x/a.jpg/100x100bb.jpg", 300)).toBe("https://x/a.jpg/300x300bb.jpg");
    expect(resizeItunesArtwork(undefined, 300)).toBeNull();
  });

  it("builds a keyless search request", async () => {
    const fetchImpl = vi.fn(async (_url: string) => json(itunesFixture));
    const provider = createItunesProvider({ fetchImpl, limiter: new RateLimiter(0), country: "GB" });
    expect(provider.isConfigured()).toBe(true);
    const tracks = await provider.searchTracks({ term: "lofi beats", limit: 30, artistOnly: true });
    expect(tracks).toHaveLength(2);
    const url = new URL(fetchImpl.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe("https://itunes.apple.com/search");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ term: "lofi beats", entity: "song", limit: "30", country: "GB", attribute: "artistTerm" });
  });
});

describe("Jamendo mapper and provider", () => {
  it("maps full-length CC tracks", () => {
    const [a, b] = mapJamendoResults(jamendoFixture.results);
    expect(a).toMatchObject({
      source: "jamendo",
      externalId: "168",
      previewOnly: false,
      genre: "Chillout",
      tags: ["chillout", "lounge", "relaxing"],
      licenseName: "CC BY-NC-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-nc-sa/3.0/",
      externalUrl: "https://www.jamendo.com/track/168",
      popularity: 54321,
      year: 2019,
      durationSec: 245,
    });
    expect(b).toMatchObject({ album: "Single", licenseName: "CC BY 4.0", artworkUrl: null });
  });

  it("names CC licences", () => {
    expect(ccLicenseName("https://creativecommons.org/publicdomain/zero/1.0/")).toBe("CC0 1.0");
    expect(ccLicenseName("https://example.com/other")).toBe("Creative Commons");
    expect(ccLicenseName(undefined)).toBeNull();
  });

  it("is not configured without a client id and never calls the API", async () => {
    const fetchImpl = vi.fn();
    const provider = createJamendoProvider({ clientId: "", fetchImpl });
    expect(provider.isConfigured()).toBe(false);
    await expect(provider.searchTracks({ tags: ["chill"], limit: 10 })).rejects.toBeInstanceOf(ProviderError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sends fuzzytags + popularity order and surfaces API-level failures without leaking the key", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(jamendoFixture))
      .mockResolvedValueOnce(json({ headers: { status: "failed", code: 5, error_message: "Invalid Client Id" }, results: [] }));
    const provider = createJamendoProvider({ clientId: "secret-id", fetchImpl, limiter: new RateLimiter(0) });
    expect(await provider.searchTracks({ tags: ["chillout", "relaxing"], limit: 200, offset: 200 })).toHaveLength(2);
    const url = new URL(fetchImpl.mock.calls[0][0]);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: "secret-id",
      fuzzytags: "chillout relaxing",
      order: "popularity_total",
      offset: "200",
      audioformat: "mp32",
    });
    const err = await provider.searchTracks({ term: "x", limit: 1 }).catch((e: Error) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect((err as Error).message).toContain("Invalid Client Id");
    expect((err as Error).message).not.toContain("secret-id");
  });
});

describe("fetchJson", () => {
  it("retries 429/5xx with exponential backoff and honours Retry-After", async () => {
    const sleep = vi.fn((_ms: number) => Promise.resolve());
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({}, 503))
      .mockResolvedValueOnce(json({}, 429, { "retry-after": "2" }))
      .mockResolvedValueOnce(json({ ok: true }));
    await expect(fetchJson("https://x", { fetchImpl, sleep, retries: 3, backoffMs: 100 })).resolves.toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([100, 2000]);
  });

  it("does not retry client errors", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json({}, 404));
    await expect(fetchJson("https://x", { fetchImpl, sleep: noSleep, retries: 3 })).rejects.toMatchObject({ status: 404, retryable: false });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("retries network errors and gives up after the configured attempts", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(fetchJson("https://x", { fetchImpl, sleep: noSleep, retries: 2, label: "iTunes" })).rejects.toThrow("iTunes: network error");
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("aborts slow requests after the timeout", async () => {
    const fetchImpl = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
      });
    await expect(fetchJson("https://x", { fetchImpl, sleep: noSleep, retries: 0, timeoutMs: 20 })).rejects.toThrow(/timed out after 20ms/);
  });
});

describe("RateLimiter", () => {
  it("spaces request starts by the minimum interval", async () => {
    let now = 0;
    const waits: number[] = [];
    const limiter = new RateLimiter(
      3000,
      () => now,
      async (ms) => {
        waits.push(ms);
        now += ms;
      },
    );
    await Promise.all([limiter.acquire(), limiter.acquire(), limiter.acquire()]);
    expect(waits).toEqual([3000, 3000]);
    now += 10_000;
    await limiter.acquire();
    expect(waits).toEqual([3000, 3000]);
  });
});

describe("moods", () => {
  it("infers moods from genres and tags on word boundaries", () => {
    expect(inferMoods("Chillout", ["lounge"])).toContain("calm");
    expect(inferMoods("Dance", [])).toContain("party");
    expect(inferMoods("Instrumental")).toContain("focus");
    expect(inferMoods("Trapdoor")).toEqual([]);
  });

  it("maps every mood to Jamendo tags and iTunes terms", () => {
    for (const m of MOOD_DEFINITIONS) {
      expect(m.jamendoTags.length).toBeGreaterThan(0);
      expect(m.itunesTerms.length).toBeGreaterThan(0);
    }
  });

  it("builds sync plans covering every mood", () => {
    const itunes = buildSyncPlan("itunes");
    const jamendo = buildSyncPlan("jamendo");
    for (const m of MOOD_DEFINITIONS) {
      expect(itunes.some((j) => j.moods.includes(m.id))).toBe(true);
      expect(jamendo.filter((j) => j.moods.includes(m.id))).toHaveLength(2);
    }
    // The first N iTunes jobs cover all moods (interleaved) so short cron runs stay balanced.
    expect(new Set(itunes.slice(0, MOOD_DEFINITIONS.length).flatMap((j) => j.moods)).size).toBe(MOOD_DEFINITIONS.length);
  });
});
