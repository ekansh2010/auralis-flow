import type { QueryFilter, SortOrder } from "mongoose";
import { isTest } from "../config/env.js";
import { Artist, ISong, Song } from "../models/index.js";
import { escapeRegex } from "../utils/helpers.js";
import type { PublicSong } from "./serializers.js";

/* ---------------------- Catalogue visibility ---------------------- */

let playableCache: { value: boolean; at: number } | null = null;
const PLAYABLE_CACHE_MS = 60_000;

/** Whether any song with real audio exists (cached briefly per instance). */
export const hasPlayableCatalog = async (): Promise<boolean> => {
  if (!isTest && playableCache && Date.now() - playableCache.at < PLAYABLE_CACHE_MS) return playableCache.value;
  const value = Boolean(await Song.exists({ playable: true }));
  playableCache = { value, at: Date.now() };
  return value;
};

export const invalidateCatalogCache = (): void => {
  playableCache = null;
};

/**
 * Listings show only playable songs once real tracks exist, so the legacy fictional
 * demo songs (no audio) disappear from browse/search/moods but keep working by id
 * (likes, playlists and history still resolve them).
 */
export const visibleSongFilter = async (): Promise<QueryFilter<ISong>> => ((await hasPlayableCatalog()) ? { playable: true } : {});

/**
 * Serialises songs with their artist names using ONE artist query for the
 * whole batch (no N+1).
 */
export const serializeSongs = async (songs: ISong[]): Promise<PublicSong[]> => {
  if (songs.length === 0) return [];
  const artistIds = [...new Set(songs.map((s) => s.artistId))];
  const artists = await Artist.find({ id: { $in: artistIds } }, { id: 1, name: 1 }).lean();
  const names = new Map(artists.map((a) => [a.id, a.name]));
  return songs.map((s) => ({
    id: s.id,
    title: s.title,
    artist: names.get(s.artistId) ?? "Unknown Artist",
    artistId: s.artistId,
    album: s.album,
    duration: s.duration,
    coverGradient: s.coverGradient,
    genre: s.genre,
    moods: s.moods ?? [],
    plays: s.plays,
    year: s.year,
    source: s.source ?? (s.audioUrl ? "custom" : "demo"),
    audioUrl: s.audioUrl ?? null,
    previewOnly: Boolean(s.previewOnly),
    playable: Boolean(s.audioUrl),
    artworkUrl: s.artworkUrl ?? null,
    artworkThumbUrl: s.artworkThumbUrl ?? s.artworkUrl ?? null,
    licenseName: s.licenseName ?? null,
    licenseUrl: s.licenseUrl ?? null,
    externalUrl: s.externalUrl ?? null,
    tags: s.tags ?? [],
  }));
};

export const serializeSong = async (song: ISong): Promise<PublicSong> => (await serializeSongs([song]))[0];

/** Loads songs by id preserving the given order and silently dropping unknown ids. */
export const findSongsByIds = async (ids: string[]): Promise<PublicSong[]> => {
  if (ids.length === 0) return [];
  const docs = await Song.find({ id: { $in: ids } }).lean();
  const byId = new Map(docs.map((d) => [d.id, d]));
  const ordered = ids.map((id) => byId.get(id)).filter((d): d is NonNullable<typeof d> => Boolean(d));
  return serializeSongs(ordered);
};

export interface SongSearch {
  q?: string;
  genre?: string;
  mood?: string;
  artistId?: string;
  sort: "popular" | "newest" | "title" | "duration";
  page: number;
  limit: number;
}

const SORTS: Record<SongSearch["sort"], Record<string, SortOrder>> = {
  // Preferred source first (Jamendo full tracks > custom > iTunes previews > demo).
  popular: { sourceRank: -1, plays: -1, popularity: -1, id: 1 },
  newest: { year: -1, createdAt: -1, id: 1 },
  title: { title: 1, id: 1 },
  duration: { duration: 1, id: 1 },
};

export const searchSongs = async (params: SongSearch) => {
  const filter: QueryFilter<ISong> = { ...(await visibleSongFilter()) };
  if (params.genre) filter.genre = new RegExp(`^${escapeRegex(params.genre)}$`, "i");
  if (params.mood) filter.moods = params.mood;
  if (params.artistId) filter.artistId = params.artistId;
  if (params.q) {
    // Every word must match some field, so "norwegian wood beatles" finds a title + artist combination.
    const words = [...new Set(params.q.split(/\s+/).filter(Boolean))].slice(0, 6);
    filter.$and = await Promise.all(
      words.map(async (word) => {
        const rx = new RegExp(escapeRegex(word), "i");
        const matchingArtists = await Artist.find({ name: rx }, { id: 1 }).lean();
        return { $or: [{ title: rx }, { album: rx }, { genre: rx }, { tags: rx }, { artistId: { $in: matchingArtists.map((a) => a.id) } }] };
      }),
    );
  }

  const [docs, total] = await Promise.all([
    Song.find(filter)
      .sort(SORTS[params.sort])
      .skip((params.page - 1) * params.limit)
      .limit(params.limit)
      .lean(),
    Song.countDocuments(filter),
  ]);
  return { items: await serializeSongs(docs), total, page: params.page, limit: params.limit };
};
