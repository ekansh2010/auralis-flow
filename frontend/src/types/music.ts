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
}

export interface UserStats {
  likedCount: number;
  playCount: number;
  minutesListened: number;
  playlistCount: number;
  topGenres: { genre: string; count: number }[];
  topArtists: { artistId: string; name: string; count: number }[];
}
