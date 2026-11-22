import type { IArtist, IMood, IPlaylist, IUser } from "../models/index.js";

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: IUser["role"];
  theme: IUser["theme"];
  createdAt: string;
}

export const toPublicUser = (u: Pick<IUser, "id" | "username" | "email" | "role" | "theme" | "createdAt">): PublicUser => ({
  id: u.id,
  username: u.username,
  email: u.email,
  role: u.role,
  theme: u.theme ?? "neon-noir",
  createdAt: new Date(u.createdAt).toISOString(),
});

export interface PublicSong {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  album: string;
  duration: number;
  coverGradient: string;
  genre: string;
  moods: string[];
  plays: number;
  year: number;
}

export interface PublicArtist {
  id: string;
  name: string;
  genre: string;
  avatarGradient: string;
  monthlyListeners: number;
  songCount?: number;
}

export const toPublicArtist = (a: IArtist, songCount?: number): PublicArtist => ({
  id: a.id,
  name: a.name,
  genre: a.genre,
  avatarGradient: a.avatarGradient,
  monthlyListeners: a.monthlyListeners,
  ...(songCount === undefined ? {} : { songCount }),
});

export interface PublicMood {
  id: string;
  name: string;
  emoji: string;
  description: string;
  gradient: string;
  songCount: number;
}

export const toPublicMood = (m: IMood, songCount: number): PublicMood => ({
  id: m.id,
  name: m.name,
  emoji: m.emoji,
  description: m.description,
  gradient: m.gradient,
  songCount,
});

export interface PublicPlaylist {
  id: string;
  name: string;
  description: string;
  coverGradient: string;
  songIds: string[];
  songCount: number;
  type: IPlaylist["type"];
  mood: string | null;
  ownerId: string | null;
  isPublic: boolean;
  editorial: boolean;
  createdAt: string;
  updatedAt: string;
}

export const toPublicPlaylist = (p: IPlaylist): PublicPlaylist => ({
  id: p.id,
  name: p.name,
  description: p.description,
  coverGradient: p.coverGradient,
  songIds: p.songIds,
  songCount: p.songIds.length,
  type: p.type,
  mood: p.mood ?? null,
  ownerId: p.ownerId ?? null,
  isPublic: p.isPublic,
  editorial: !p.ownerId,
  createdAt: new Date(p.createdAt).toISOString(),
  updatedAt: new Date(p.updatedAt).toISOString(),
});
