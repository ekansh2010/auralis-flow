import { Request, Response } from "express";
import type { QueryFilter } from "mongoose";
import { IPlaylist, Playlist, Song } from "../models/index.js";
import { currentUser, AuthUser } from "../middleware/auth.middleware.js";
import { HttpError } from "../utils/httpError.js";
import { generateId, gradientFor } from "../utils/helpers.js";
import { toPublicPlaylist } from "../services/serializers.js";
import { findSongsByIds } from "../services/song.service.js";

const canView = (p: IPlaylist, user?: AuthUser) => !p.ownerId || p.isPublic || p.ownerId === user?.id || user?.role === "admin";
const canEdit = (p: IPlaylist, user: AuthUser) => (p.ownerId ? p.ownerId === user.id : false) || user.role === "admin";

/** Loads a playlist the caller may see. Private playlists of others 404 (no existence leak). */
const loadVisible = async (id: string, user?: AuthUser) => {
  const playlist = await Playlist.findOne({ id });
  if (!playlist || !canView(playlist, user)) throw HttpError.notFound("Playlist not found");
  return playlist;
};

const loadEditable = async (id: string, user: AuthUser) => {
  const playlist = await loadVisible(id, user);
  if (!canEdit(playlist, user)) throw HttpError.forbidden("You can only modify your own playlists");
  return playlist;
};

/** Rejects unknown song ids with a single query and returns them de-duplicated in order. */
const validateSongIds = async (ids: string[]): Promise<string[]> => {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return unique;
  const found = await Song.find({ id: { $in: unique } }, { id: 1 }).lean();
  const known = new Set(found.map((s) => s.id));
  const missing = unique.filter((id) => !known.has(id));
  if (missing.length) throw HttpError.badRequest(`Unknown song ids: ${missing.slice(0, 5).join(", ")}`);
  return unique;
};

export const listPlaylists = async (req: Request, res: Response) => {
  const scope = (req.query as { scope: "all" | "mine" | "editorial" }).scope;
  const user = req.user;
  if (scope === "mine" && !user) throw HttpError.unauthorized("Sign in to see your playlists");

  let filter: QueryFilter<IPlaylist>;
  if (scope === "editorial") filter = { ownerId: null };
  else if (scope === "mine") filter = { ownerId: user!.id };
  else filter = user ? { $or: [{ ownerId: null }, { ownerId: user.id }] } : { ownerId: null };

  const playlists = await Playlist.find(filter).sort({ ownerId: 1, createdAt: 1, id: 1 }).lean();
  res.json(playlists.map(toPublicPlaylist));
};

export const getPlaylist = async (req: Request, res: Response) => {
  const playlist = await loadVisible(String(req.params.id), req.user);
  res.json({ ...toPublicPlaylist(playlist.toObject()), songs: await findSongsByIds(playlist.songIds) });
};

export const createPlaylist = async (req: Request, res: Response) => {
  const user = currentUser(req);
  const body = req.body as {
    name: string;
    description: string;
    coverGradient?: string;
    songIds: string[];
    isPublic: boolean;
    editorial: boolean;
    type?: IPlaylist["type"];
    mood?: string;
  };
  if ((body.editorial || body.type || body.mood) && user.role !== "admin") {
    throw HttpError.forbidden("Only admins can create editorial playlists");
  }
  const id = generateId("pl");
  const playlist = await Playlist.create({
    id,
    name: body.name,
    description: body.description,
    coverGradient: body.coverGradient ?? gradientFor(id),
    songIds: await validateSongIds(body.songIds),
    type: body.type ?? "manual",
    mood: body.mood,
    ownerId: body.editorial ? null : user.id,
    isPublic: body.editorial ? true : body.isPublic,
  });
  res.status(201).json(toPublicPlaylist(playlist.toObject()));
};

export const updatePlaylist = async (req: Request, res: Response) => {
  const user = currentUser(req);
  const playlist = await loadEditable(String(req.params.id), user);
  const body = req.body as Partial<Pick<IPlaylist, "name" | "description" | "coverGradient" | "songIds" | "isPublic">>;
  if (body.songIds) body.songIds = await validateSongIds(body.songIds);
  playlist.set(body);
  await playlist.save();
  res.json(toPublicPlaylist(playlist.toObject()));
};

export const deletePlaylist = async (req: Request, res: Response) => {
  const playlist = await loadEditable(String(req.params.id), currentUser(req));
  await Playlist.deleteOne({ id: playlist.id });
  res.status(204).end();
};

export const addSongToPlaylist = async (req: Request, res: Response) => {
  const user = currentUser(req);
  const playlist = await loadEditable(String(req.params.id), user);
  const { songId } = req.body as { songId: string };
  if (!(await Song.exists({ id: songId }))) throw HttpError.notFound("Song not found");
  if (playlist.songIds.length >= 500) throw HttpError.badRequest("Playlist is full (500 songs max)");
  // $addToSet keeps the operation idempotent and race-free.
  const updated = await Playlist.findOneAndUpdate({ id: playlist.id }, { $addToSet: { songIds: songId } }, { new: true }).lean();
  res.json(toPublicPlaylist(updated!));
};

export const removeSongFromPlaylist = async (req: Request, res: Response) => {
  const user = currentUser(req);
  const playlist = await loadEditable(String(req.params.id), user);
  const songId = String(req.params.songId);
  if (!playlist.songIds.includes(songId)) throw HttpError.notFound("Song is not in this playlist");
  const updated = await Playlist.findOneAndUpdate({ id: playlist.id }, { $pull: { songIds: songId } }, { new: true }).lean();
  res.json(toPublicPlaylist(updated!));
};
