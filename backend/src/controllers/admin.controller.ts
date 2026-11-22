import { Request, Response } from "express";
import type { QueryFilter } from "mongoose";
import { Artist, IUser, Like, Mood, Play, Playlist, Song, User } from "../models/index.js";
import { currentUser } from "../middleware/auth.middleware.js";
import { toPublicUser } from "../services/serializers.js";
import { HttpError } from "../utils/httpError.js";
import { escapeRegex } from "../utils/helpers.js";

export const overview = async (_req: Request, res: Response) => {
  const [users, admins, songs, artists, moods, playlists, likes, plays] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: "admin" }),
    Song.countDocuments(),
    Artist.countDocuments(),
    Mood.countDocuments(),
    Playlist.countDocuments(),
    Like.countDocuments(),
    Play.countDocuments(),
  ]);
  res.json({ users, admins, songs, artists, moods, playlists, likes, plays });
};

export const listUsers = async (req: Request, res: Response) => {
  const { q, page, limit } = req.query as unknown as { q?: string; page: number; limit: number };
  const filter: QueryFilter<IUser> = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ username: rx }, { email: rx }];
  }
  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1, id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);
  res.json({ items: users.map(toPublicUser), total, page, limit });
};

const ensureNotLastAdmin = async (targetRole: IUser["role"]) => {
  if (targetRole === "admin" && (await User.countDocuments({ role: "admin" })) <= 1) {
    throw HttpError.conflict("Cannot remove the last remaining admin");
  }
};

export const setRole = async (req: Request, res: Response) => {
  const me = currentUser(req);
  const id = String(req.params.id);
  const { role } = req.body as { role: IUser["role"] };
  if (id === me.id) throw HttpError.badRequest("You cannot change your own role");
  const user = await User.findOne({ id });
  if (!user) throw HttpError.notFound("User not found");
  if (role === "user") await ensureNotLastAdmin(user.role);
  user.role = role;
  // Role is always read from the DB on each request, so the change is effective immediately.
  await user.save();
  res.json(toPublicUser(user));
};

export const deleteUser = async (req: Request, res: Response) => {
  const me = currentUser(req);
  const id = String(req.params.id);
  if (id === me.id) throw HttpError.badRequest("You cannot delete your own account from the admin panel");
  const user = await User.findOne({ id }).lean();
  if (!user) throw HttpError.notFound("User not found");
  await ensureNotLastAdmin(user.role);
  await Promise.all([User.deleteOne({ id }), Like.deleteMany({ userId: id }), Play.deleteMany({ userId: id }), Playlist.deleteMany({ ownerId: id })]);
  res.status(204).end();
};
