import { Request, Response } from "express";
import { Artist, Like, Play, Playlist, Song } from "../models/index.js";
import { HttpError } from "../utils/httpError.js";
import { generateId } from "../utils/helpers.js";
import { invalidateCatalogCache, searchSongs, serializeSong, SongSearch } from "../services/song.service.js";
import { recordPlay } from "../services/library.service.js";
import { liveSearch } from "../services/musicSync.service.js";
import { env } from "../config/env.js";

/** Below this many local matches a first-page search also asks the live provider. */
const LIVE_SEARCH_THRESHOLD = 5;

export const listSongs = async (req: Request, res: Response) => {
  const params = req.query as unknown as SongSearch;
  let result = await searchSongs(params);
  if (env.MUSIC_LIVE_SEARCH && params.q && params.page === 1 && result.total < LIVE_SEARCH_THRESHOLD) {
    // Fallback: fetch from the provider, upsert into the catalogue, answer from the DB.
    const fetched = await liveSearch(params.q);
    if (fetched > 0) result = await searchSongs(params);
  }
  res.json(result);
};

/** Admin-supplied audio makes a song "custom" and playable. */
const audioFields = (body: { audioUrl?: string | null }) =>
  body.audioUrl === undefined ? {} : { playable: Boolean(body.audioUrl), ...(body.audioUrl ? { source: "custom", sourceRank: 2 } : {}) };

export const getSong = async (req: Request, res: Response) => {
  const song = await Song.findOne({ id: req.params.id }).lean();
  if (!song) throw HttpError.notFound("Song not found");
  res.json(await serializeSong(song));
};

const assertArtist = async (artistId: string) => {
  if (!(await Artist.exists({ id: artistId }))) throw HttpError.badRequest("artistId: Artist does not exist");
};

export const createSong = async (req: Request, res: Response) => {
  const body = req.body as { id?: string; artistId: string; audioUrl?: string | null };
  await assertArtist(body.artistId);
  const id = body.id ?? generateId("s");
  if (await Song.exists({ id })) throw HttpError.conflict("A song with this id already exists");
  const song = await Song.create({ ...body, ...audioFields(body), id });
  invalidateCatalogCache();
  res.status(201).json(await serializeSong(song.toObject()));
};

export const updateSong = async (req: Request, res: Response) => {
  const body = req.body as { artistId?: string; audioUrl?: string | null };
  if (body.artistId) await assertArtist(body.artistId);
  const song = await Song.findOneAndUpdate({ id: req.params.id }, { $set: { ...body, ...audioFields(body) } }, { new: true, runValidators: true }).lean();
  invalidateCatalogCache();
  if (!song) throw HttpError.notFound("Song not found");
  res.json(await serializeSong(song));
};

/** Deletes a song and cleans every reference to it (playlists, likes, history). */
export const deleteSong = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const result = await Song.deleteOne({ id });
  if (result.deletedCount === 0) throw HttpError.notFound("Song not found");
  await Promise.all([
    Playlist.updateMany({ songIds: id }, { $pull: { songIds: id } }),
    Like.deleteMany({ songId: id }),
    Play.deleteMany({ songId: id }),
  ]);
  res.status(204).end();
};

export const playSong = async (req: Request, res: Response) => {
  const plays = await recordPlay(String(req.params.id), req.user?.id);
  res.status(201).json({ songId: req.params.id, plays });
};
