/** Shapes returned by the Aurolis API (see backend/src/services/serializers.ts). */

export interface Song {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  album: string;
  /** Seconds. */
  duration: number;
  coverGradient: string;
  genre: string;
  moods: string[];
  plays: number;
  year: number;
  /** "jamendo" = full-length Creative Commons, "itunes" = 30 s preview, "demo" = fictional, no audio. */
  source?: "demo" | "custom" | "itunes" | "jamendo";
  audioUrl?: string | null;
  previewOnly?: boolean;
  playable?: boolean;
  artworkUrl?: string | null;
  artworkThumbUrl?: string | null;
  licenseName?: string | null;
  licenseUrl?: string | null;
  /** Apple Music / Jamendo page for attribution. */
  externalUrl?: string | null;
  tags?: string[];
}

/** AI reading of a photo or sentence (POST /api/ai/vibe). */
export interface Vibe {
  title: string;
  description: string;
  seen: string;
  moods: { id: string; weight: number }[];
  energy: number;
  genres: string[];
  keywords: string[];
  palette: string[];
}

export interface VibeSong extends Song {
  /** Why the ranker picked it, e.g. ["Calm", "Acoustic", "rain"]. */
  reasons: string[];
}

export interface VibeMatch {
  vibe: Vibe;
  songs: VibeSong[];
}

export interface RecommendedSong extends Song {
  reason: string;
}

export interface HistorySong extends Song {
  lastPlayedAt: string;
}

export interface Artist {
  id: string;
  name: string;
  genre: string;
  avatarGradient: string;
  monthlyListeners: number;
  imageUrl?: string | null;
  source?: string;
  externalUrl?: string | null;
  songCount?: number;
}

export interface Mood {
  id: string;
  name: string;
  emoji: string;
  description: string;
  gradient: string;
  songCount: number;
}

export interface MoodDetail extends Mood {
  songs: Song[];
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  coverGradient: string;
  songIds: string[];
  songCount: number;
  type: "manual" | "auto" | "mood";
  mood: string | null;
  ownerId: string | null;
  isPublic: boolean;
  editorial: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PlaylistDetail extends Playlist {
  songs: Song[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export type ThemeId = "neon-noir" | "aurora" | "solar" | "forest" | "mono";

export interface User {
  id: string;
  username: string;
  email: string;
  role: "user" | "admin";
  theme: ThemeId;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface CatalogStats {
  songCount: number;
  artistCount: number;
  moodCount: number;
  totalPlays: number;
  totalDurationSeconds: number;
  genres: { genre: string; count: number }[];
  sources?: Record<string, number>;
  providers?: { primary: "itunes" | "jamendo"; jamendoConfigured: boolean; itunesConfigured: boolean };
}

export interface UserStats {
  likedCount: number;
  playCount: number;
  minutesListened: number;
  playlistCount: number;
  topGenres: { genre: string; count: number }[];
  topArtists: { artistId: string; name: string; count: number }[];
}
