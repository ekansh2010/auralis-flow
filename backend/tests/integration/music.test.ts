import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import itunesFixture from "../fixtures/itunes-search.json";
import jamendoFixture from "../fixtures/jamendo-tracks.json";
import { api, auth, registerAdmin, registerUser, seedCatalog } from "../helpers";
import { env } from "../../src/config/env";
import { Artist, Mood, Playlist, Song, SyncState } from "../../src/models";
import { RateLimiter } from "../../src/music/http";
import { setProviderOverrides } from "../../src/music/providers";
import { createItunesProvider } from "../../src/music/providers/itunes";
import { createJamendoProvider } from "../../src/music/providers/jamendo";
import { resetLiveSearchCache, runSync, upsertTracks } from "../../src/services/musicSync.service";
import { mapItunesResults } from "../../src/music/providers/itunes";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let itunesFetch: ReturnType<typeof vi.fn>;
let jamendoFetch: ReturnType<typeof vi.fn>;

const useProviders = (jamendoKey = "") => {
  itunesFetch = vi.fn(async () => json(itunesFixture));
  jamendoFetch = vi.fn(async () => json(jamendoFixture));
  const fast = { limiter: new RateLimiter(0), sleep: () => Promise.resolve() };
  setProviderOverrides({
    itunes: createItunesProvider({ fetchImpl: itunesFetch, ...fast }),
    jamendo: createJamendoProvider({ clientId: jamendoKey, fetchImpl: jamendoFetch, ...fast }),
  });
};

beforeEach(() => {
  useProviders();
  resetLiveSearchCache();
});

afterEach(() => {
  setProviderOverrides({});
  env.CRON_SECRET = undefined;
  env.MUSIC_LIVE_SEARCH = false;
});

describe("upsertTracks", () => {
  it("is idempotent and accumulates moods", async () => {
    const tracks = mapItunesResults(itunesFixture.results);
    const first = await upsertTracks(tracks, ["focus"]);
    expect(first).toMatchObject({ received: 2, inserted: 2, artistsCreated: 2 });
    const again = await upsertTracks(tracks, ["calm"]);
    expect(again).toMatchObject({ received: 2, inserted: 0, artistsCreated: 0 });

    expect(await Song.countDocuments()).toBe(2);
    expect(await Artist.countDocuments()).toBe(2);
    const song = await Song.findOne({ source: "itunes", externalId: "1001" }).lean();
    expect(song).toMatchObject({ id: "it-1001", playable: true, previewOnly: true, sourceRank: 1, plays: 0 });
    expect(song!.moods).toEqual(expect.arrayContaining(["focus", "calm"]));
  });

  it("keeps play counts and reuses an existing artist with the same name", async () => {
    await Artist.create({ id: "a-existing", name: "sunny days", genre: "Pop", avatarGradient: "#123456" });
    const tracks = mapItunesResults(itunesFixture.results);
    await upsertTracks(tracks);
    await Song.updateOne({ id: "it-1002" }, { plays: 7 });
    await upsertTracks(tracks);
    const song = await Song.findOne({ id: "it-1002" }).lean();
    expect(song).toMatchObject({ artistId: "a-existing", plays: 7 });
  });
});

describe("runSync", () => {
  it("imports iTunes previews when Jamendo is not configured, creates missing moods and mood mixes", async () => {
    const summary = await runSync({ maxJobs: 3 });
    expect(summary).toMatchObject({ provider: "itunes", jobsRun: 3, inserted: 2, errors: [] });
    expect(jamendoFetch).not.toHaveBeenCalled();
    expect(await Mood.exists({ id: "party" })).toBeTruthy();
    const mix = await Playlist.findOne({ id: "mix-focus" }).lean();
    expect(mix?.songIds).toContain("it-1001");
    // Cursor persisted for the next incremental run.
    expect((await SyncState.findOne({ id: "music:itunes" }).lean())?.cursor).toBe(3);
  });

  it("prefers Jamendo when a client id is configured", async () => {
    useProviders("test-client");
    const summary = await runSync({ maxJobs: 1 });
    expect(summary.provider).toBe("jamendo");
    expect(itunesFetch).not.toHaveBeenCalled();
    expect(await Song.countDocuments({ source: "jamendo", previewOnly: false })).toBe(2);
  });

  it("re-points existing editorial mood playlists at real tracks", async () => {
    await seedCatalog();
    await runSync({ maxJobs: 2 });
    const p1 = await Playlist.findOne({ id: "p1" }).lean(); // focus playlist from the demo seed
    expect(p1!.songIds.every((id) => id.startsWith("it-"))).toBe(true);
  });

  it("stops early when the provider keeps failing", async () => {
    itunesFetch.mockImplementation(async () => json({}, 404));
    const summary = await runSync({ maxJobs: 10 });
    expect(summary.jobsRun).toBe(3);
    expect(summary.errors).toHaveLength(3);
  });
});

describe("catalogue visibility", () => {
  it("hides audio-less demo songs from listings once real tracks exist, but keeps them resolvable", async () => {
    await seedCatalog();
    expect((await api().get("/api/songs")).body.total).toBe(18);
    await runSync({ maxJobs: 1 });

    const list = await api().get("/api/songs");
    expect(list.body.total).toBe(2);
    expect(list.body.items[0]).toMatchObject({ source: "itunes", playable: true, previewOnly: true });
    expect(list.body.items[0].audioUrl).toMatch(/^https:\/\//);

    const demo = await api().get("/api/songs/1");
    expect(demo.status).toBe(200);
    expect(demo.body).toMatchObject({ source: "demo", playable: false, audioUrl: null });

    const artists = await api().get("/api/artists");
    expect(artists.body.every((a: { source: string }) => a.source === "itunes")).toBe(true);
    const stats = await api().get("/api/stats");
    expect(stats.body).toMatchObject({ songCount: 2, sources: { itunes: 2 }, providers: { primary: "itunes", jamendoConfigured: false } });
  });

  it("lists Jamendo tracks before iTunes previews", async () => {
    await upsertTracks(mapItunesResults(itunesFixture.results), ["calm"]);
    useProviders("k");
    await runSync({ maxJobs: 1 });
    const res = await api().get("/api/moods/calm");
    expect(res.body.songs[0].source).toBe("jamendo");
    expect(res.body.songs[0]).toMatchObject({ licenseName: "CC BY-NC-SA 3.0", previewOnly: false });
  });
});

describe("live search fallback", () => {
  it("queries the provider when few local results exist and upserts them", async () => {
    env.MUSIC_LIVE_SEARCH = true;
    const res = await api().get("/api/songs").query({ q: "morning glow" });
    expect(res.status).toBe(200);
    expect(res.body.items.map((s: { title: string }) => s.title)).toContain("Morning Glow");
    expect(itunesFetch).toHaveBeenCalledTimes(1);
    // Same term again within the TTL: served from the DB only.
    await api().get("/api/songs").query({ q: "morning glow" });
    expect(itunesFetch).toHaveBeenCalledTimes(1);
  });

  it("still answers when the provider is down", async () => {
    env.MUSIC_LIVE_SEARCH = true;
    itunesFetch.mockRejectedValue(new TypeError("fetch failed"));
    const res = await api().get("/api/songs").query({ q: "nothing" });
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it("matches multi-word queries across title and artist", async () => {
    await upsertTracks(mapItunesResults(itunesFixture.results));
    const res = await api().get("/api/songs").query({ q: "morning sunny" });
    expect(res.body.items.map((s: { title: string }) => s.title)).toEqual(["Morning Glow"]);
    expect((await api().get("/api/songs").query({ q: "morning lofi" })).body.total).toBe(0);
  });

  it("is skipped when disabled", async () => {
    await api().get("/api/songs").query({ q: "morning glow" });
    expect(itunesFetch).not.toHaveBeenCalled();
  });
});

describe("cron + admin sync endpoints", () => {
  it("rejects cron calls without the right bearer secret", async () => {
    expect((await api().get("/api/cron/sync")).status).toBe(401); // no secret configured
    env.CRON_SECRET = "s3cret-value";
    expect((await api().get("/api/cron/sync")).status).toBe(401);
    expect((await api().get("/api/cron/sync").set("Authorization", "Bearer wrong")).status).toBe(401);
    expect(itunesFetch).not.toHaveBeenCalled();
  });

  it("runs an incremental batch with the right secret", async () => {
    env.CRON_SECRET = "s3cret-value";
    const res = await api().get("/api/cron/sync").set("Authorization", "Bearer s3cret-value");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ provider: "itunes", inserted: 2 });
    expect(res.body.jobsRun).toBeGreaterThan(0);
  });

  it("admin sync is admin-only and validates the provider", async () => {
    const user = await registerUser();
    expect((await api().post("/api/admin/sync").set(auth(user.token)).send({})).status).toBe(403);
    const admin = await registerAdmin();
    const res = await api().post("/api/admin/sync").set(auth(admin.token)).send({ maxJobs: 2 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ provider: "itunes", jobsRun: 2 });
    const jam = await api().post("/api/admin/sync").set(auth(admin.token)).send({ provider: "jamendo" });
    expect(jam.status).toBe(400);
    const status = await api().get("/api/admin/sync").set(auth(admin.token));
    expect(status.body).toMatchObject({ providers: { primary: "itunes" }, sources: { itunes: { count: 2, playable: 2 } } });
  });
});
