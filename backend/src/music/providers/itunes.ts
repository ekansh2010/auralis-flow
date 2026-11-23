import { env } from "../../config/env.js";
import { fetchJson, FetchLike, RateLimiter, Sleep } from "../http.js";
import type { MusicProvider, NormalizedTrack, TrackQuery } from "../types.js";

/**
 * iTunes Search API (https://itunes.apple.com/search) — keyless, ~20 requests/minute.
 * Provides 30-second previews + artwork. Apple's terms require linking back to the
 * Apple Music page (`trackViewUrl`), which we store as `externalUrl`.
 */

export const ITUNES_SEARCH_URL = "https://itunes.apple.com/search";

export interface ItunesTrack {
  wrapperType?: string;
  kind?: string;
  trackId?: number;
  artistId?: number;
  artistName?: string;
  collectionName?: string;
  trackName?: string;
  artistViewUrl?: string;
  trackViewUrl?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  releaseDate?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
  trackExplicitness?: string;
  isStreamable?: boolean;
}

export interface ItunesResponse {
  resultCount?: number;
  results?: ItunesTrack[];
}

const clip = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value);

/** Replaces the "100x100bb" size token in an mzstatic artwork URL. */
export const resizeItunesArtwork = (url: string | undefined, size: number): string | null =>
  url ? url.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/i, `/${size}x${size}bb.$1`) : null;

const httpsOnly = (url: string | undefined): string | null => (url && url.startsWith("https://") ? url : null);

/** Maps raw iTunes results to normalized tracks; non-songs and results without a preview are dropped. */
export const mapItunesResults = (results: ItunesTrack[] = []): NormalizedTrack[] => {
  const tracks: NormalizedTrack[] = [];
  results.forEach((r, index) => {
    const audioUrl = httpsOnly(r.previewUrl);
    if (r.kind !== "song" || !r.trackId || !audioUrl || !r.trackName || !r.artistName) return;
    const year = r.releaseDate ? new Date(r.releaseDate).getUTCFullYear() : NaN;
    const genre = clip(r.primaryGenreName?.trim() || "Various", 50);
    tracks.push({
      source: "itunes",
      externalId: String(r.trackId),
      title: clip(r.trackName.trim(), 150),
      artistName: clip(r.artistName.trim(), 100),
      artistExternalId: String(r.artistId ?? r.artistName.toLowerCase()),
      artistUrl: httpsOnly(r.artistViewUrl),
      album: clip(r.collectionName?.trim() || "Single", 150),
      durationSec: Math.max(1, Math.round((r.trackTimeMillis ?? 30_000) / 1000)),
      genre,
      tags: [genre.toLowerCase()],
      year: Number.isFinite(year) ? year : new Date().getUTCFullYear(),
      audioUrl,
      previewOnly: true,
      artworkUrl: resizeItunesArtwork(r.artworkUrl100, 600),
      artworkThumbUrl: resizeItunesArtwork(r.artworkUrl100, 200),
      externalUrl: httpsOnly(r.trackViewUrl),
      licenseName: null,
      licenseUrl: null,
      // Search results come back in relevance order; use rank as a popularity proxy.
      popularity: Math.max(1, 100 - index),
    });
  });
  return tracks;
};

export interface ItunesProviderOptions {
  fetchImpl?: FetchLike;
  limiter?: RateLimiter;
  sleep?: Sleep;
  country?: string;
  timeoutMs?: number;
  retries?: number;
}

/** One limiter per process: ~20 requests/minute → one request every 3 s. */
export const itunesLimiter = new RateLimiter(3100);

export const createItunesProvider = (options: ItunesProviderOptions = {}): MusicProvider => ({
  id: "itunes",
  label: "iTunes Search API",
  isConfigured: () => true,
  async searchTracks(query: TrackQuery) {
    const term = (query.term ?? query.tags?.join(" ") ?? "").trim();
    if (!term) return [];
    const params = new URLSearchParams({
      term,
      media: "music",
      entity: "song",
      limit: String(Math.min(200, Math.max(1, query.limit))),
      country: options.country ?? env.ITUNES_COUNTRY,
    });
    if (query.artistOnly) params.set("attribute", "artistTerm");
    const data = await fetchJson<ItunesResponse>(`${ITUNES_SEARCH_URL}?${params}`, {
      fetchImpl: options.fetchImpl,
      limiter: options.limiter ?? itunesLimiter,
      sleep: options.sleep,
      timeoutMs: options.timeoutMs ?? 8000,
      retries: options.retries ?? 2,
      backoffMs: 2000,
      // Apple answers 403 when the per-IP budget is exhausted.
      retryStatuses: [403, 408, 429, 500, 502, 503, 504],
      label: "iTunes",
    });
    return mapItunesResults(data.results);
  },
});
