import { Request, Response } from "express";
import type { PipelineStage, QueryFilter } from "mongoose";
import { Artist, ISong, Mood, Song } from "../models/index.js";
import { HttpError } from "../utils/httpError.js";
import { generateId } from "../utils/helpers.js";
import { toPublicArtist, toPublicMood } from "../services/serializers.js";
import { hasPlayableCatalog, serializeSongs, visibleSongFilter } from "../services/song.service.js";
import { providerStatus } from "../music/providers/index.js";

/** Song counts grouped by artist or mood in a single aggregation (no per-item queries). */
const songCountsBy = async (field: "artistId" | "moods", match: QueryFilter<ISong> = {}): Promise<Map<string, number>> => {
  const pipeline: PipelineStage[] = [
    { $match: match as Record<string, unknown> },
    ...(field === "moods"
      ? [{ $unwind: "$moods" }, { $group: { _id: "$moods", count: { $sum: 1 } } }]
      : [{ $group: { _id: "$artistId", count: { $sum: 1 } } }]),
  ] as PipelineStage[];
  const rows = await Song.aggregate<{ _id: string; count: number }>(pipeline);
  return new Map(rows.map((r) => [r._id, r.count]));
};

/* ----------------------------- Artists ----------------------------- */

export const listArtists = async (req: Request, res: Response) => {
  const realCatalog = await hasPlayableCatalog();
  const [artists, counts] = await Promise.all([
    Artist.find({}).sort({ monthlyListeners: -1, name: 1 }).lean(),
    songCountsBy("artistId", realCatalog ? { playable: true } : {}),
  ]);
  // With a real catalogue, hide artists that only have demo (audio-less) songs and
  // rank by how many playable tracks they have.
  const visible = realCatalog
    ? artists.filter((a) => (counts.get(a.id) ?? 0) > 0).sort((a, b) => b.monthlyListeners - a.monthlyListeners || (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name))
    : artists;
  const { limit } = req.query as { limit?: number };
  res.json(visible.slice(0, limit ?? visible.length).map((a) => toPublicArtist(a, counts.get(a.id) ?? 0)));
};

export const getArtist = async (req: Request, res: Response) => {
  const artist = await Artist.findOne({ id: req.params.id }).lean();
  if (!artist) throw HttpError.notFound("Artist not found");
  const songs = await Song.find({ artistId: artist.id, ...(await visibleSongFilter()) })
    .sort({ sourceRank: -1, plays: -1, popularity: -1 })
    .lean();
  res.json({ ...toPublicArtist(artist, songs.length), songs: await serializeSongs(songs) });
};

export const createArtist = async (req: Request, res: Response) => {
  const body = req.body as { id?: string };
  const id = body.id ?? generateId("a");
  if (await Artist.exists({ id })) throw HttpError.conflict("An artist with this id already exists");
  const artist = await Artist.create({ ...body, id });
  res.status(201).json(toPublicArtist(artist.toObject(), 0));
};

export const updateArtist = async (req: Request, res: Response) => {
  const artist = await Artist.findOneAndUpdate({ id: req.params.id }, { $set: req.body }, { new: true, runValidators: true }).lean();
  if (!artist) throw HttpError.notFound("Artist not found");
  res.json(toPublicArtist(artist));
};

export const deleteArtist = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!(await Artist.exists({ id }))) throw HttpError.notFound("Artist not found");
  if (await Song.exists({ artistId: id })) throw HttpError.conflict("Artist still has songs; delete or reassign them first");
  await Artist.deleteOne({ id });
  res.status(204).end();
};

/* ------------------------------ Moods ------------------------------ */

export const listMoods = async (_req: Request, res: Response) => {
  const [moods, counts] = await Promise.all([Mood.find({}).sort({ order: 1, name: 1 }).lean(), songCountsBy("moods", await visibleSongFilter())]);
  res.json(moods.map((m) => toPublicMood(m, counts.get(m.id) ?? 0)));
};

/** Max tracks returned in a mood mix (songCount still reports the full total). */
const MOOD_MIX_LIMIT = 100;

export const getMood = async (req: Request, res: Response) => {
  const mood = await Mood.findOne({ id: req.params.id }).lean();
  if (!mood) throw HttpError.notFound("Mood not found");
  const filter = { moods: mood.id, ...(await visibleSongFilter()) };
  const [songs, total] = await Promise.all([
    Song.find(filter).sort({ sourceRank: -1, plays: -1, popularity: -1, id: 1 }).limit(MOOD_MIX_LIMIT).lean(),
    Song.countDocuments(filter),
  ]);
  res.json({ ...toPublicMood(mood, total), songs: await serializeSongs(songs) });
};

export const createMood = async (req: Request, res: Response) => {
  const body = req.body as { id: string };
  if (await Mood.exists({ id: body.id })) throw HttpError.conflict("A mood with this id already exists");
  const mood = await Mood.create(body);
  res.status(201).json(toPublicMood(mood.toObject(), 0));
};

export const updateMood = async (req: Request, res: Response) => {
  const mood = await Mood.findOneAndUpdate({ id: req.params.id }, { $set: req.body }, { new: true, runValidators: true }).lean();
  if (!mood) throw HttpError.notFound("Mood not found");
  const count = await Song.countDocuments({ moods: mood.id });
  res.json(toPublicMood(mood, count));
};

export const deleteMood = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const result = await Mood.deleteOne({ id });
  if (result.deletedCount === 0) throw HttpError.notFound("Mood not found");
  await Song.updateMany({ moods: id }, { $pull: { moods: id } });
  res.status(204).end();
};

/* ------------------------------ Stats ------------------------------ */

/** Public catalogue overview used by the Library header and the anonymous Profile page. */
export const catalogStats = async (_req: Request, res: Response) => {
  const match = (await visibleSongFilter()) as Record<string, unknown>;
  const [totals, genres, artistIds, moodCount, sources] = await Promise.all([
    Song.aggregate<{ songs: number; plays: number; seconds: number }>([
      { $match: match },
      { $group: { _id: null, songs: { $sum: 1 }, plays: { $sum: "$plays" }, seconds: { $sum: "$duration" } } },
    ]),
    Song.aggregate<{ _id: string; count: number }>([
      { $match: match },
      { $group: { _id: "$genre", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
    Song.distinct("artistId", match),
    Mood.countDocuments(),
    Song.aggregate<{ _id: string | null; count: number }>([{ $match: match }, { $group: { _id: "$source", count: { $sum: 1 } } }]),
  ]);
  const t = totals[0] ?? { songs: 0, plays: 0, seconds: 0 };
  res.json({
    songCount: t.songs,
    artistCount: artistIds.length,
    moodCount,
    totalPlays: t.plays,
    totalDurationSeconds: t.seconds,
    genres: genres.map((g) => ({ genre: g._id, count: g.count })),
    sources: Object.fromEntries(sources.map((s) => [s._id ?? "demo", s.count])),
    providers: providerStatus(),
  });
};
