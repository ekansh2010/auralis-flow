import type { AnyBulkWriteOperation } from "mongoose";
import { Artist, ISong, Mood, Playlist, Song, SOURCE_RANK, SyncState } from "../models/index.js";
import { CASE_INSENSITIVE, gradientFor } from "../utils/helpers.js";
import { logger } from "../utils/logger.js";
import { ITUNES_FEATURED_ARTISTS, inferMoods, MOOD_DEFINITIONS, MOOD_IDS } from "../music/moods.js";
import { resolveProvider, type ProviderChoice } from "../music/providers/index.js";
import type { MusicProvider, NormalizedTrack, ProviderId, TrackQuery } from "../music/types.js";
import { invalidateCatalogCache } from "./song.service.js";

/* ------------------------------------------------------------------ */
/* Plan                                                                */
/* ------------------------------------------------------------------ */

export interface SyncJob {
  key: string;
  query: TrackQuery;
  moods: string[];
}

/** Tracks requested per Jamendo page (API max 200) and pages per mood. */
const JAMENDO_PAGE = 200;
const JAMENDO_PAGES_PER_MOOD = 2;
const ITUNES_PER_TERM = 30;
const ITUNES_PER_ARTIST = 25;

/**
 * Every query the importer runs for a provider, in a stable order so the cron can
 * walk it incrementally with a persisted cursor.
 *  - Jamendo: popular tracks per mood via fuzzytags, 2 pages × 200 → ~1000-2000 CC tracks.
 *  - iTunes: curated search terms per mood + popular artists → several hundred previews.
 */
export const buildSyncPlan = (provider: ProviderId): SyncJob[] => {
  if (provider === "jamendo") {
    const jobs: SyncJob[] = [];
    for (let page = 0; page < JAMENDO_PAGES_PER_MOOD; page += 1) {
      for (const mood of MOOD_DEFINITIONS) {
        jobs.push({
          key: `jamendo:mood:${mood.id}:${page}`,
          query: { tags: mood.jamendoTags, limit: JAMENDO_PAGE, offset: page * JAMENDO_PAGE },
          moods: [mood.id],
        });
      }
    }
    return jobs;
  }
  const jobs: SyncJob[] = [];
  const maxTerms = Math.max(...MOOD_DEFINITIONS.map((m) => m.itunesTerms.length));
  // Interleave moods so a partial run still covers every mood.
  for (let i = 0; i < maxTerms; i += 1) {
    for (const mood of MOOD_DEFINITIONS) {
      const term = mood.itunesTerms[i];
      if (term) jobs.push({ key: `itunes:mood:${mood.id}:${term}`, query: { term, limit: ITUNES_PER_TERM }, moods: [mood.id] });
    }
  }
  for (const artist of ITUNES_FEATURED_ARTISTS) {
    jobs.push({
      key: `itunes:artist:${artist.name}`,
      query: { term: artist.name, artistOnly: true, limit: ITUNES_PER_ARTIST },
      moods: artist.moods,
    });
  }
  return jobs;
};

/* ------------------------------------------------------------------ */
/* Upserts                                                             */
/* ------------------------------------------------------------------ */

const PREFIX: Record<ProviderId, string> = { itunes: "it", jamendo: "jm" };
const safeId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 40);
export const songIdFor = (t: Pick<NormalizedTrack, "source" | "externalId">) => `${PREFIX[t.source]}-${safeId(t.externalId)}`;
const artistIdFor = (t: NormalizedTrack) => `${PREFIX[t.source]}-artist-${safeId(t.artistExternalId)}`;

export interface UpsertResult {
  received: number;
  inserted: number;
  updated: number;
  artistsCreated: number;
}

/** Creates artists that do not exist yet (matched by provider id, then by case-insensitive name). */
const resolveArtists = async (tracks: NormalizedTrack[]): Promise<{ ids: Map<string, string>; created: number }> => {
  const keyOf = (t: NormalizedTrack) => `${t.source}:${t.artistExternalId}`;
  const firstByKey = new Map<string, NormalizedTrack>();
  for (const t of tracks) if (!firstByKey.has(keyOf(t))) firstByKey.set(keyOf(t), t);
  const reps = [...firstByKey.values()];

  const lookup = async () =>
    Artist.find({
      $or: [
        ...(["itunes", "jamendo"] as const).map((source) => ({
          source,
          externalId: { $in: reps.filter((t) => t.source === source).map((t) => t.artistExternalId) },
        })),
        { name: { $in: reps.map((t) => t.artistName) } },
      ],
    })
      .collation(CASE_INSENSITIVE)
      .select({ id: 1, name: 1, source: 1, externalId: 1 })
      .lean();

  const index = (docs: Awaited<ReturnType<typeof lookup>>) => {
    const byExternal = new Map<string, string>();
    const byName = new Map<string, string>();
    for (const a of docs) {
      if (a.source && a.externalId) byExternal.set(`${a.source}:${a.externalId}`, a.id);
      byName.set(a.name.toLowerCase(), a.id);
    }
    return (t: NormalizedTrack) => byExternal.get(keyOf(t)) ?? byName.get(t.artistName.toLowerCase());
  };

  let find = index(await lookup());
  const missing = new Map<string, NormalizedTrack>(); // by lowercased name (artist names are unique)
  for (const t of reps) if (!find(t) && !missing.has(t.artistName.toLowerCase())) missing.set(t.artistName.toLowerCase(), t);

  let created = 0;
  if (missing.size) {
    try {
      const res = await Artist.insertMany(
        [...missing.values()].map((t) => ({
          id: artistIdFor(t),
          name: t.artistName,
          genre: t.genre,
          avatarGradient: gradientFor(t.artistName),
          monthlyListeners: 0,
          source: t.source,
          externalId: t.artistExternalId,
          imageUrl: t.artworkThumbUrl,
          externalUrl: t.artistUrl,
        })),
        { ordered: false },
      );
      created = res.length;
    } catch (err) {
      // Duplicates from a concurrent sync are fine; anything else is a real failure.
      const e = err as { code?: number; writeErrors?: { code?: number; err?: { code?: number } }[]; insertedDocs?: unknown[] };
      const allDup = e.code === 11000 || (e.writeErrors ?? []).every((w) => (w.code ?? w.err?.code) === 11000);
      if (!allDup) throw err;
      created = e.insertedDocs?.length ?? 0;
    }
    find = index(await lookup());
  }

  const ids = new Map<string, string>();
  for (const t of reps) {
    const id = find(t);
    if (id) ids.set(keyOf(t), id);
  }
  return { ids, created };
};

/**
 * Idempotent upsert keyed by (source, externalId). Metadata is refreshed on every run,
 * moods accumulate ($addToSet), popularity only grows ($max) and the public `id`,
 * in-app play count and cover gradient are set once on insert.
 */
export const upsertTracks = async (tracks: NormalizedTrack[], moods: string[] = []): Promise<UpsertResult> => {
  const unique = [...new Map(tracks.map((t) => [`${t.source}:${t.externalId}`, t])).values()];
  if (unique.length === 0) return { received: 0, inserted: 0, updated: 0, artistsCreated: 0 };

  const { ids: artistIds, created } = await resolveArtists(unique);
  const now = new Date();
  const ops: AnyBulkWriteOperation<ISong>[] = [];
  for (const t of unique) {
    const artistId = artistIds.get(`${t.source}:${t.artistExternalId}`);
    if (!artistId) continue;
    const trackMoods = [...new Set([...moods, ...inferMoods(t.genre, t.tags)])].filter((m) => MOOD_IDS.includes(m));
    const id = songIdFor(t);
    ops.push({
      updateOne: {
        filter: { source: t.source, externalId: t.externalId },
        update: {
          $set: {
            title: t.title,
            artistId,
            album: t.album,
            duration: t.durationSec,
            genre: t.genre,
            year: t.year,
            sourceRank: SOURCE_RANK[t.source],
            audioUrl: t.audioUrl,
            previewOnly: t.previewOnly,
            playable: true,
            artworkUrl: t.artworkUrl,
            artworkThumbUrl: t.artworkThumbUrl,
            tags: t.tags,
            licenseName: t.licenseName,
            licenseUrl: t.licenseUrl,
            externalUrl: t.externalUrl,
            syncedAt: now,
          },
          $max: { popularity: t.popularity },
          $setOnInsert: { id, plays: 0, coverGradient: gradientFor(id) },
          $addToSet: { moods: { $each: trackMoods } },
        },
        upsert: true,
      },
    });
  }
  const res = await Song.bulkWrite(ops, { ordered: false });
  return { received: unique.length, inserted: res.upsertedCount, updated: res.modifiedCount, artistsCreated: created };
};

/** Adds moods from the taxonomy that are missing (never edits admin-customised moods). */
export const ensureMoods = async (): Promise<number> => {
  const existing = new Set((await Mood.find({}, { id: 1 }).lean()).map((m) => m.id));
  const missing = MOOD_DEFINITIONS.filter((m) => !existing.has(m.id)).map(({ id, name, emoji, description, gradient, order }) => ({
    id,
    name,
    emoji,
    description,
    gradient,
    order,
  }));
  if (missing.length) await Mood.insertMany(missing, { ordered: false }).catch(() => undefined);
  return missing.length;
};

const MIX_SIZE = 30;
const MAX_PER_ARTIST = 2;

/** Top playable tracks for a mood: preferred source first, then popularity, max 2 per artist. */
export const topTracksForMood = async (mood: string, size = MIX_SIZE): Promise<string[]> => {
  const candidates = await Song.find({ playable: true, moods: mood }, { id: 1, artistId: 1 })
    .sort({ sourceRank: -1, popularity: -1, plays: -1, id: 1 })
    .limit(size * 10)
    .lean();
  const perArtist = new Map<string, number>();
  const picked: string[] = [];
  for (const s of candidates) {
    const n = perArtist.get(s.artistId) ?? 0;
    if (n >= MAX_PER_ARTIST) continue;
    perArtist.set(s.artistId, n + 1);
    picked.push(s.id);
    if (picked.length >= size) break;
  }
  return picked;
};

/**
 * Points every editorial mood playlist at real, playable tracks (keeping playlist ids,
 * so links keep working) and creates a "<Mood> Mix" for moods that have none.
 */
export const refreshEditorialPlaylists = async (): Promise<number> => {
  const moods = await Mood.find({}).lean();
  const editorial = await Playlist.find({ ownerId: null, mood: { $in: moods.map((m) => m.id) } }).lean();
  let updated = 0;
  for (const mood of moods) {
    const songIds = await topTracksForMood(mood.id);
    if (songIds.length === 0) continue;
    const lists = editorial.filter((p) => p.mood === mood.id);
    if (lists.length === 0) {
      const def = MOOD_DEFINITIONS.find((d) => d.id === mood.id);
      await Playlist.updateOne(
        { id: `mix-${mood.id}` },
        {
          $set: { songIds },
          $setOnInsert: {
            id: `mix-${mood.id}`,
            name: `${mood.name} Mix`,
            description: def?.description ?? mood.description ?? `${mood.name} tracks`,
            coverGradient: mood.gradient,
            type: "mood",
            mood: mood.id,
            ownerId: null,
            isPublic: true,
          },
        },
        { upsert: true },
      );
      updated += 1;
    } else {
      for (const p of lists) {
        await Playlist.updateOne({ id: p.id }, { $set: { songIds } });
        updated += 1;
      }
    }
  }
  return updated;
};

/* ------------------------------------------------------------------ */
/* Runs                                                                */
/* ------------------------------------------------------------------ */

export interface SyncOptions {
  provider?: ProviderChoice;
  /** Max provider queries in this run (default: the whole plan). */
  maxJobs?: number;
  /** Stop starting new queries after this many ms (keeps serverless runs within limits). */
  budgetMs?: number;
  /** Estimated duration of one query; a job only starts if it fits in the remaining budget. */
  jobEstimateMs?: number;
  /** Restrict to these moods (job keys containing the mood). */
  moods?: string[];
  /** Persist and continue from the stored cursor (cron) instead of starting at 0. */
  resume?: boolean;
  onProgress?: (message: string) => void;
}

export interface SyncSummary {
  provider: ProviderId;
  jobsRun: number;
  planSize: number;
  cursor: number;
  received: number;
  inserted: number;
  updated: number;
  artistsCreated: number;
  playlistsRefreshed: number;
  errors: { job: string; message: string }[];
  durationMs: number;
  totalPlayable: number;
}

const stateId = (provider: ProviderId) => `music:${provider}`;

export const runSync = async (options: SyncOptions = {}): Promise<SyncSummary> => {
  const started = Date.now();
  const provider: MusicProvider = resolveProvider(options.provider ?? "auto");
  let plan = buildSyncPlan(provider.id);
  if (options.moods?.length) {
    const wanted = new Set(options.moods);
    plan = plan.filter((j) => j.moods.some((m) => wanted.has(m)));
  }
  const maxJobs = Math.min(options.maxJobs ?? plan.length, plan.length);
  const budgetMs = options.budgetMs ?? Number.POSITIVE_INFINITY;
  const estimate = options.jobEstimateMs ?? 0;

  await ensureMoods();
  const state = options.resume ? await SyncState.findOne({ id: stateId(provider.id) }).lean() : null;
  let cursor = plan.length ? (state?.cursor ?? 0) % plan.length : 0;

  const summary: SyncSummary = {
    provider: provider.id,
    jobsRun: 0,
    planSize: plan.length,
    cursor,
    received: 0,
    inserted: 0,
    updated: 0,
    artistsCreated: 0,
    playlistsRefreshed: 0,
    errors: [],
    durationMs: 0,
    totalPlayable: 0,
  };

  let consecutiveFailures = 0;
  while (summary.jobsRun < maxJobs && Date.now() - started + estimate < budgetMs) {
    const job = plan[cursor];
    try {
      const tracks = await provider.searchTracks(job.query);
      const res = await upsertTracks(tracks, job.moods);
      summary.received += res.received;
      summary.inserted += res.inserted;
      summary.updated += res.updated;
      summary.artistsCreated += res.artistsCreated;
      consecutiveFailures = 0;
      options.onProgress?.(`${job.key}: ${res.received} tracks (${res.inserted} new)`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      summary.errors.push({ job: job.key, message });
      consecutiveFailures += 1;
      logger.warn(`Music sync job ${job.key} failed: ${message}`);
      options.onProgress?.(`${job.key}: FAILED ${message}`);
    }
    summary.jobsRun += 1;
    cursor = (cursor + 1) % plan.length;
    // The provider is clearly down (or the key is wrong); don't burn the whole budget.
    if (consecutiveFailures >= 3) break;
  }
  summary.cursor = cursor;

  summary.playlistsRefreshed = await refreshEditorialPlaylists();
  invalidateCatalogCache();
  summary.totalPlayable = await Song.countDocuments({ playable: true });
  summary.durationMs = Date.now() - started;

  if (options.resume || options.maxJobs !== undefined) {
    await SyncState.updateOne(
      { id: stateId(provider.id) },
      { $set: { cursor, lastRunAt: new Date(), lastResult: { ...summary, errors: summary.errors.slice(0, 10) } } },
      { upsert: true },
    );
  }
  return summary;
};

export const syncStatus = async () => {
  const [states, bySource] = await Promise.all([
    SyncState.find({}).lean(),
    Song.aggregate<{ _id: string | null; count: number; playable: number }>([
      { $group: { _id: "$source", count: { $sum: 1 }, playable: { $sum: { $cond: ["$playable", 1, 0] } } } },
    ]),
  ]);
  return {
    sources: Object.fromEntries(bySource.map((s) => [s._id ?? "demo", { count: s.count, playable: s.playable }])),
    runs: states.map((s) => ({ id: s.id, cursor: s.cursor, lastRunAt: s.lastRunAt, lastResult: s.lastResult })),
  };
};

/* ------------------------------------------------------------------ */
/* Live search fallback                                                */
/* ------------------------------------------------------------------ */

const recentLiveSearches = new Map<string, number>();
const LIVE_SEARCH_TTL_MS = 15 * 60 * 1000;
const LIVE_SEARCH_MAX_KEYS = 500;

export const resetLiveSearchCache = () => recentLiveSearches.clear();

/**
 * Queries the primary provider for `term` and upserts the results so the catalogue
 * grows with what people search for. Each term is fetched at most once per 15 min
 * per instance; failures are logged and swallowed (search must still answer).
 */
export const liveSearch = async (term: string, limit = 25): Promise<number> => {
  const key = term.trim().toLowerCase();
  if (key.length < 2) return 0;
  const now = Date.now();
  const last = recentLiveSearches.get(key);
  if (last && now - last < LIVE_SEARCH_TTL_MS) return 0;
  if (recentLiveSearches.size >= LIVE_SEARCH_MAX_KEYS) recentLiveSearches.clear();
  recentLiveSearches.set(key, now);
  try {
    const provider = resolveProvider("auto");
    const tracks = await provider.searchTracks({ term: term.trim(), limit });
    const res = await upsertTracks(tracks);
    if (res.inserted) invalidateCatalogCache();
    return res.received;
  } catch (err) {
    logger.warn(`Live search for "${key}" failed: ${err instanceof Error ? err.message : String(err)}`);
    return 0;
  }
};

export const sourceCounts = async () => {
  const rows = await Song.aggregate<{ _id: string | null; count: number }>([
    { $match: { playable: true } },
    { $group: { _id: "$source", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((r) => [r._id ?? "custom", r.count])) as Record<string, number>;
};
