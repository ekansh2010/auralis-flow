import { Router } from "express";
import { z } from "zod";
import { deleteLike, history, listLikes, putLike, recommend, stats } from "../controllers/library.controller.js";
import { authenticate, optionalAuth } from "../middleware/auth.middleware.js";
import { writeLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { songIdParam } from "../validation/common.js";

const limitQuery = (max: number, fallback: number) => z.object({ limit: z.coerce.number().int().min(1).max(max).default(fallback) });

/** Mounted at /api/me — the signed-in user's personal library. */
export const meRouter = Router();
meRouter.use(authenticate);
meRouter.get("/likes", listLikes);
meRouter.put("/likes/:songId", writeLimiter, validate(songIdParam, "params"), putLike);
meRouter.delete("/likes/:songId", writeLimiter, validate(songIdParam, "params"), deleteLike);
meRouter.get("/history", validate(limitQuery(50, 12), "query"), history);
meRouter.get("/stats", stats);

/** Mounted at /api/recommendations — personalised when signed in, popularity-based otherwise. */
export const recommendationRouter = Router();
recommendationRouter.get("/", optionalAuth, validate(limitQuery(50, 8), "query"), recommend);
