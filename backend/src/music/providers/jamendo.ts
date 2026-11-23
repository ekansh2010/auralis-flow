import { env } from "../../config/env.js";
import { fetchJson, FetchLike, ProviderError, RateLimiter, Sleep } from "../http.js";
import type { MusicProvider, NormalizedTrack, TrackQuery } from "../types.js";

/**
 * Jamendo API v3.0 — free, full-length Creative Commons tracks. Requires a
 * `client_id` (JAMENDO_CLIENT_ID); without it the provider reports itself as not
 * configured and the app falls back to iTunes previews.
 */

export const JAMENDO_TRACKS_URL = "https://api.jamendo.com/v3.0/tracks/";

export interface JamendoTrack {
  id?: string;
  name?: string;
  duration?: number;
  artist_id?: string;
  artist_name?: string;
  album_name?: string;
  releasedate?: string;
  image?: string;
  album_image?: string;
  audio?: string;
  shareurl?: string;
  license_ccurl?: string;
  musicinfo?: { tags?: { genres?: string[]; instruments?: string[]; vartags?: string[] } };
  stats?: { rate_listened_total?: number; rate_downloads_total?: number; favorited?: number; likes?: number };
}

export interface JamendoResponse {
  headers?: { status?: string; code?: number; error_message?: string; results_count?: number };
  results?: JamendoTrack[];
}

const clip = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value);
const toHttps = (url: string | undefined): string | null => {
  if (!url) return null;
  if (url.startsWith("https://")) return url;
  if (url.startsWith("http://")) return `https://${url.slice("http://".length)}`;
  return null;
};
const titleCase = (s: string) => s.replace(/(^|[\s-])([a-z])/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase());

/** "http://creativecommons.org/licenses/by-nc-sa/3.0/" → "CC BY-NC-SA 3.0". */
export const ccLicenseName = (url: string | undefined): string | null => {
  if (!url) return null;
  const match = /creativecommons\.org\/(?:licenses|publicdomain)\/([a-z-]+)\/(\d+(?:\.\d+)?)/i.exec(url);
  if (!match) return "Creative Commons";
  const kind = match[1].toLowerCase();
  if (kind === "zero") return `CC0 ${match[2]}`;
  return `CC ${kind.toUpperCase()} ${match[2]}`;
};

export const mapJamendoResults = (results: JamendoTrack[] = []): NormalizedTrack[] => {
  const tracks: NormalizedTrack[] = [];
  results.forEach((r, index) => {
    const audioUrl = toHttps(r.audio);
    if (!r.id || !audioUrl || !r.name || !r.artist_name) return;
    const tagsInfo = r.musicinfo?.tags ?? {};
    const genres = (tagsInfo.genres ?? []).map((g) => g.toLowerCase());
    const tags = [...new Set([...genres, ...(tagsInfo.vartags ?? []).map((t) => t.toLowerCase())])].slice(0, 20);
    const year = r.releasedate ? Number(r.releasedate.slice(0, 4)) : NaN;
    const artwork = toHttps(r.image || r.album_image);
    const listened = r.stats?.rate_listened_total;
    tracks.push({
      source: "jamendo",
      externalId: String(r.id),
      title: clip(r.name.trim(), 150),
      artistName: clip(r.artist_name.trim(), 100),
      artistExternalId: String(r.artist_id ?? r.artist_name.toLowerCase()),
      artistUrl: r.artist_id ? `https://www.jamendo.com/artist/${encodeURIComponent(r.artist_id)}` : null,
      album: clip(r.album_name?.trim() || "Single", 150),
      durationSec: Math.max(1, Math.round(r.duration ?? 1)),
      genre: clip(genres[0] ? titleCase(genres[0]) : "Various", 50),
      tags,
      year: Number.isFinite(year) && year > 1900 ? year : new Date().getUTCFullYear(),
      audioUrl,
      previewOnly: false,
      artworkUrl: artwork,
      artworkThumbUrl: artwork,
      externalUrl: toHttps(r.shareurl),
      licenseName: ccLicenseName(r.license_ccurl),
      licenseUrl: toHttps(r.license_ccurl),
      popularity: typeof listened === "number" && listened > 0 ? listened : Math.max(1, 1000 - index),
    });
  });
  return tracks;
};

export interface JamendoProviderOptions {
  clientId?: string;
  fetchImpl?: FetchLike;
  limiter?: RateLimiter;
  sleep?: Sleep;
  timeoutMs?: number;
  retries?: number;
}

export const jamendoLimiter = new RateLimiter(300);

export const createJamendoProvider = (options: JamendoProviderOptions = {}): MusicProvider => {
  const clientId = () => options.clientId ?? env.JAMENDO_CLIENT_ID;
  return {
    id: "jamendo",
    label: "Jamendo",
    isConfigured: () => Boolean(clientId()),
    async searchTracks(query: TrackQuery) {
      const id = clientId();
      if (!id) throw new ProviderError("Jamendo: JAMENDO_CLIENT_ID is not configured", undefined, false);
      const params = new URLSearchParams({
        client_id: id,
        format: "json",
        limit: String(Math.min(200, Math.max(1, query.limit))),
        offset: String(query.offset ?? 0),
        include: "musicinfo licenses stats",
        audioformat: "mp32",
        imagesize: "500",
      });
      if (query.term) {
        params.set(query.artistOnly ? "artist_name" : "search", query.term);
        params.set("order", "relevance");
      } else {
        params.set("order", "popularity_total");
      }
      if (query.tags?.length) params.set("fuzzytags", query.tags.join(" "));

      const data = await fetchJson<JamendoResponse>(`${JAMENDO_TRACKS_URL}?${params}`, {
        fetchImpl: options.fetchImpl,
        limiter: options.limiter ?? jamendoLimiter,
        sleep: options.sleep,
        timeoutMs: options.timeoutMs ?? 10_000,
        retries: options.retries ?? 2,
        label: "Jamendo",
      });
      if (data.headers?.status && data.headers.status !== "success") {
        // e.g. code 5 = invalid client id. Never echo the URL (it contains the client id).
        throw new ProviderError(`Jamendo: ${data.headers.error_message ?? "request failed"} (code ${data.headers.code ?? "?"})`);
      }
      return mapJamendoResults(data.results);
    },
  };
};
