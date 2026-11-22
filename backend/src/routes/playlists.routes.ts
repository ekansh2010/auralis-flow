import { Router } from "express";
import {
  addSongToPlaylist,
  createPlaylist,
  deletePlaylist,
  getPlaylist,
  listPlaylists,
  removeSongFromPlaylist,
  updatePlaylist,
} from "../controllers/playlists.controller.js";
import { authenticate, optionalAuth } from "../middleware/auth.middleware.js";
import { writeLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { idParam, playlistSongParams } from "../validation/common.js";
import { addSongSchema, createPlaylistSchema, playlistQuery, updatePlaylistSchema } from "../validation/playlist.validation.js";

const router = Router();

router.get("/", optionalAuth, validate(playlistQuery, "query"), listPlaylists);
router.get("/:id", optionalAuth, validate(idParam, "params"), getPlaylist);
router.post("/", writeLimiter, authenticate, validate(createPlaylistSchema), createPlaylist);
router.patch("/:id", writeLimiter, authenticate, validate(idParam, "params"), validate(updatePlaylistSchema), updatePlaylist);
router.delete("/:id", writeLimiter, authenticate, validate(idParam, "params"), deletePlaylist);
router.post("/:id/songs", writeLimiter, authenticate, validate(idParam, "params"), validate(addSongSchema), addSongToPlaylist);
router.delete("/:id/songs/:songId", writeLimiter, authenticate, validate(playlistSongParams, "params"), removeSongFromPlaylist);

export default router;
