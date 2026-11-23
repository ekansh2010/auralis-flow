import { Like, Play, Song, Playlist, Artist, ISong } from "../models/index.js";
import { HttpError } from "../utils/httpError.js";
import { findSongsByIds, serializeSongs, visibleSongFilter } from "./song.service.js";
import type { PublicSong } from "./serializers.js";

export const assertSongExists = async (songId: string): Promise<void> => {
  if (!(await Song.exists({ id: songId }))) throw HttpError.notFound("Song not found");
};

export const likedSongIds = async (userId: string): Promise<string[]> => {
  const likes = await Like.find({ userId }, { songId: 1 }).sort({ createdAt: -1 }).lean();
  return likes.map((l) => l.songId);
};

export const likeSong = async (userId: string, songId: string): Promise<boolean> => {
  await assertSongExists(songId);
  const res = await Like.updateOne({ userId, songId }, { $setOnInsert: { userId, songId } }, { upsert: true });
  return res.upsertedCount > 0;
};

export const unlikeSong = async (userId: string, songId: string): Promise<boolean> => {
  const res = await Like.deleteOne({ userId, songId });
  return res.deletedCount > 0;
};

/** Records a play: increments the global counter and, for signed-in users, their history. */
export const recordPlay = async (songId: string, userId?: string): Promise<number> => {
  const song = await Song.findOneAndUpdate({ id: songId }, { $inc: { plays: 1 } }, { new: true, projection: { plays: 1 } }).lean();
  if (!song) throw HttpError.notFound("Song not found");
  if (userId) await Play.create({ userId, songId });
  return song.plays;
};

/** Most recent distinct songs the user played (one aggregation, then one batch song load). */
export const recentlyPlayed = async (userId: string, limit: number): Promise<(PublicSong & { lastPlayedAt: string })[]> => {
  const rows = await Play.aggregate<{ _id: string; lastPlayedAt: Date }>([
    { $match: { userId } },
    { $group: { _id: "$songId", lastPlayedAt: { $max: "$playedAt" } } },
    { $sort: { lastPlayedAt: -1 } },
    { $limit: limit },
  ]);
  const songs = await findSongsByIds(rows.map((r) => r._id));
  const when = new Map(rows.map((r) => [r._id, r.lastPlayedAt]));
  return songs.map((s) => ({ ...s, lastPlayedAt: new Date(when.get(s.id)!).toISOString() }));
};

export interface UserStats {
  likedCount: number;
  playCount: number;
  minutesListened: number;
  playlistCount: number;
  topGenres: { genre: string; count: number }[];
  topArtists: { artistId: string; name: string; count: number }[];
}

/** Listening stats from plays + likes (likes count as a strong signal). */
export const userStats = async (userId: string): Promise<UserStats> => {
  const [likedCount, playlistCount, playAgg, liked] = await Promise.all([
    Like.countDocuments({ userId }),
    Playlist.countDocuments({ ownerId: userId }),
    Play.aggregate<{ _id: string; count: number }>([{ $match: { userId } }, { $group: { _id: "$songId", count: { $sum: 1 } } }]),
    Like.find({ userId }, { songId: 1 }).lean(),
  ]);

  const weights = new Map<string, number>();
  for (const p of playAgg) weights.set(p._id, (weights.get(p._id) ?? 0) + p.count);
  for (const l of liked) weights.set(l.songId, (weights.get(l.songId) ?? 0) + 2);

  const songs = await Song.find({ id: { $in: [...weights.keys()] } }, { id: 1, genre: 1, artistId: 1, duration: 1 }).lean();
  const genres = new Map<string, number>();
  const artistCounts = new Map<string, number>();
  let seconds = 0;
  const plays = new Map(playAgg.map((p) => [p._id, p.count]));
  for (const s of songs) {
    const w = weights.get(s.id) ?? 0;
    genres.set(s.genre, (genres.get(s.genre) ?? 0) + w);
    artistCounts.set(s.artistId, (artistCounts.get(s.artistId) ?? 0) + w);
    seconds += (plays.get(s.id) ?? 0) * s.duration;
  }
  const topArtistIds = [...artistCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const artistDocs = await Artist.find({ id: { $in: topArtistIds.map(([id]) => id) } }, { id: 1, name: 1 }).lean();
  const artistNames = new Map(artistDocs.map((a) => [a.id, a.name]));

  return {
    likedCount,
    playCount: playAgg.reduce((acc, p) => acc + p.count, 0),
    minutesListened: Math.round(seconds / 60),
    playlistCount,
    topGenres: [...genres.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5)
      .map(([genre, count]) => ({ genre, count })),
    topArtists: topArtistIds.map(([artistId, count]) => ({ artistId, name: artistNames.get(artistId) ?? "Unknown Artist", count })),
  };
};

export interface Recommendation extends PublicSong {
  reason: string;
}

const POPULAR_REASONS = ["Trending this week", "Popular right now", "Listeners love this", "Discovered for you", "Fresh pick for you"];

/**
 * Lightweight content-based recommender: scores unheard/unliked songs by
 * overlap with the user's liked/played genres, artists and moods, falling
 * back to popularity for anonymous or brand-new users.
 */
export const recommendations = async (userId: string | undefined, limit: number): Promise<Recommendation[]> => {
  const catalog = await Song.find(await visibleSongFilter()).lean();
  if (catalog.length === 0) return [];
  const maxPlays = Math.max(1, ...catalog.map((s) => s.plays));
  // Provider popularity scales differ (Jamendo listen counts vs iTunes rank), so normalise per source.
  const maxPopularity = new Map<string, number>();
  for (const s of catalog) {
    const key = s.source ?? "demo";
    maxPopularity.set(key, Math.max(maxPopularity.get(key) ?? 1, s.popularity ?? 0));
  }
  const popularityOf = (s: ISong) =>
    s.plays / maxPlays + ((s.popularity ?? 0) / (maxPopularity.get(s.source ?? "demo") ?? 1)) * 0.5 + (s.sourceRank ?? 0) * 0.1;

  let likedIds = new Set<string>();
  const genreW = new Map<string, number>();
  const artistW = new Map<string, number>();
  const moodW = new Map<string, number>();
  if (userId) {
    const [likes, plays] = await Promise.all([
      Like.find({ userId }, { songId: 1 }).lean(),
      Play.aggregate<{ _id: string; count: number }>([{ $match: { userId } }, { $group: { _id: "$songId", count: { $sum: 1 } } }]),
    ]);
    likedIds = new Set(likes.map((l) => l.songId));
    const signal = new Map<string, number>();
    for (const id of likedIds) signal.set(id, 3);
    for (const p of plays) signal.set(p._id, (signal.get(p._id) ?? 0) + Math.min(p.count, 5));
    const bySongId = new Map(catalog.map((s) => [s.id, s]));
    for (const [id, w] of signal) {
      const s = bySongId.get(id);
      if (!s) continue;
      genreW.set(s.genre, (genreW.get(s.genre) ?? 0) + w);
      artistW.set(s.artistId, (artistW.get(s.artistId) ?? 0) + w);
      for (const m of s.moods) moodW.set(m, (moodW.get(m) ?? 0) + w);
    }
  }

  const personalised = genreW.size > 0;
  const scoredAll = catalog
    .filter((s) => !likedIds.has(s.id))
    .map((s) => {
      const g = genreW.get(s.genre) ?? 0;
      const a = artistW.get(s.artistId) ?? 0;
      const m = s.moods.reduce((acc, mood) => acc + (moodW.get(mood) ?? 0), 0);
      const pop = popularityOf(s);
      const score = personalised ? a * 3 + g * 2 + m * 0.5 + pop : pop;
      const reason: "artist" | "genre" | "mood" | "popular" =
        personalised && a > 0 ? "artist" : personalised && g > 0 ? "genre" : personalised && m > 0 ? "mood" : "popular";
      return { song: s, score, reason };
    })
    .sort((x, y) => y.score - x.score || x.song.id.localeCompare(y.song.id));
  // Keep the mix varied: at most two picks per artist (relaxed if the catalogue is tiny).
  const perArtist = new Map<string, number>();
  const diverse = scoredAll.filter((x) => {
    const n = perArtist.get(x.song.artistId) ?? 0;
    perArtist.set(x.song.artistId, n + 1);
    return n < 2;
  });
  const scored = (diverse.length >= limit ? diverse : scoredAll).slice(0, limit);

  const serialized = await serializeSongs(scored.map((x) => x.song as ISong));
  return serialized.map((song, i) => {
    const r = scored[i];
    let reason: string;
    if (r.reason === "artist") reason = `Because you like ${song.artist}`;
    else if (r.reason === "genre") reason = `More ${song.genre} for you`;
    else if (r.reason === "mood") reason = `Matches your ${r.song.moods[0] ?? "favourite"} vibe`;
    else reason = POPULAR_REASONS[i % POPULAR_REASONS.length];
    return { ...song, reason };
  });
};
