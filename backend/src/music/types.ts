export type ProviderId = "itunes" | "jamendo";

/** Provider-independent track shape produced by the mappers and consumed by the sync. */
export interface NormalizedTrack {
  source: ProviderId;
  externalId: string;
  title: string;
  artistName: string;
  artistExternalId: string;
  artistUrl: string | null;
  album: string;
  durationSec: number;
  genre: string;
  tags: string[];
  year: number;
  audioUrl: string;
  previewOnly: boolean;
  artworkUrl: string | null;
  artworkThumbUrl: string | null;
  externalUrl: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
  popularity: number;
}

export interface TrackQuery {
  /** Free-text search term. */
  term?: string;
  /** Tag/genre hints (Jamendo fuzzytags; ignored by iTunes, which uses `term`). */
  tags?: string[];
  /** Restrict a free-text search to artist names. */
  artistOnly?: boolean;
  limit: number;
  offset?: number;
}

export interface MusicProvider {
  id: ProviderId;
  label: string;
  isConfigured(): boolean;
  searchTracks(query: TrackQuery): Promise<NormalizedTrack[]>;
}
