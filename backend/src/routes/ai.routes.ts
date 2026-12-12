import express, { Router } from "express";
import { vibeMatch } from "../controllers/ai.controller.js";
import { aiLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { vibeSchema } from "../validation/ai.validation.js";

/** Mounted at /api/ai. Photos need a larger body than the app-wide 100 kB JSON limit. */
const router = Router();
router.post("/vibe", aiLimiter, express.json({ limit: "4mb" }), validate(vibeSchema), vibeMatch);

export default router;
