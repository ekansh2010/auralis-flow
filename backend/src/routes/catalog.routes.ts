import { Router } from "express";
import {
  catalogStats,
  createArtist,
  createMood,
  deleteArtist,
  deleteMood,
  getArtist,
  getMood,
  listArtists,
  listMoods,
  updateArtist,
  updateMood,
} from "../controllers/catalog.controller.js";
import { authenticate, requireAdmin } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { idParam } from "../validation/common.js";
import { artistListQuery, createArtistSchema, createMoodSchema, updateArtistSchema, updateMoodSchema } from "../validation/catalog.validation.js";

export const artistRouter = Router();
artistRouter.get("/", validate(artistListQuery, "query"), listArtists);
artistRouter.get("/:id", validate(idParam, "params"), getArtist);
artistRouter.post("/", authenticate, requireAdmin, validate(createArtistSchema), createArtist);
artistRouter.patch("/:id", authenticate, requireAdmin, validate(idParam, "params"), validate(updateArtistSchema), updateArtist);
artistRouter.delete("/:id", authenticate, requireAdmin, validate(idParam, "params"), deleteArtist);

export const moodRouter = Router();
moodRouter.get("/", listMoods);
moodRouter.get("/:id", validate(idParam, "params"), getMood);
moodRouter.post("/", authenticate, requireAdmin, validate(createMoodSchema), createMood);
moodRouter.patch("/:id", authenticate, requireAdmin, validate(idParam, "params"), validate(updateMoodSchema), updateMood);
moodRouter.delete("/:id", authenticate, requireAdmin, validate(idParam, "params"), deleteMood);

export const statsRouter = Router();
statsRouter.get("/", catalogStats);
