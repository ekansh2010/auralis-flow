import { Router } from "express";
import { createSong, deleteSong, getSong, listSongs, playSong, updateSong } from "../controllers/songs.controller.js";
import { authenticate, optionalAuth, requireAdmin } from "../middleware/auth.middleware.js";
import { writeLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { idParam } from "../validation/common.js";
import { createSongSchema, songQuery, updateSongSchema } from "../validation/catalog.validation.js";

const router = Router();

router.get("/", validate(songQuery, "query"), listSongs);
router.get("/:id", validate(idParam, "params"), getSong);
router.post("/:id/play", writeLimiter, optionalAuth, validate(idParam, "params"), playSong);

router.post("/", authenticate, requireAdmin, validate(createSongSchema), createSong);
router.patch("/:id", authenticate, requireAdmin, validate(idParam, "params"), validate(updateSongSchema), updateSong);
router.delete("/:id", authenticate, requireAdmin, validate(idParam, "params"), deleteSong);

export default router;
