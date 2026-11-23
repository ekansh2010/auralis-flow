import { Router } from "express";
import { cronSync, requireCronSecret } from "../controllers/sync.controller.js";

const router = Router();

// Daily refresh (see vercel.json "crons"); protected by CRON_SECRET.
router.get("/sync", requireCronSecret, cronSync);

export default router;
