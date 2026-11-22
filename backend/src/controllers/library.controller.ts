import { Request, Response } from "express";
import { currentUser } from "../middleware/auth.middleware.js";
import { findSongsByIds } from "../services/song.service.js";
import { likedSongIds, likeSong, recentlyPlayed, recommendations, unlikeSong, userStats } from "../services/library.service.js";

export const listLikes = async (req: Request, res: Response) => {
  const ids = await likedSongIds(currentUser(req).id);
  res.json({ songIds: ids, songs: await findSongsByIds(ids) });
};

/** PUT is idempotent: 201 when newly liked, 200 when it was already liked. */
export const putLike = async (req: Request, res: Response) => {
  const songId = String(req.params.songId);
  const created = await likeSong(currentUser(req).id, songId);
  res.status(created ? 201 : 200).json({ songId, liked: true });
};

export const deleteLike = async (req: Request, res: Response) => {
  await unlikeSong(currentUser(req).id, String(req.params.songId));
  res.status(204).end();
};

export const history = async (req: Request, res: Response) => {
  const { limit } = req.query as unknown as { limit: number };
  res.json(await recentlyPlayed(currentUser(req).id, limit));
};

export const stats = async (req: Request, res: Response) => {
  res.json(await userStats(currentUser(req).id));
};

export const recommend = async (req: Request, res: Response) => {
  const { limit } = req.query as unknown as { limit: number };
  res.json(await recommendations(req.user?.id, limit));
};
