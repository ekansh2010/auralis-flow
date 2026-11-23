import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import { logger } from "../utils/logger.js";
import { ProviderError } from "../music/http.js";
import { providerStatus, type ProviderChoice } from "../music/providers/index.js";
import { runSync, syncStatus } from "../services/musicSync.service.js";

/**
 * Time budget for one serverless invocation. vercel.json gives the function 60 s;
 * stop starting new provider queries well before that.
 */
const CRON_BUDGET_MS = 40_000;
/** Rough upper bound for one provider query (incl. iTunes' 3 s rate-limit spacing). */
const JOB_ESTIMATE_MS = 6_000;

const safeEqual = (a: string, b: string) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
};

/** Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`. Without a configured secret the endpoint is closed. */
export const requireCronSecret = (req: Request, _res: Response, next: NextFunction) => {
  const secret = env.CRON_SECRET;
  const header = req.headers.authorization ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) return next(HttpError.unauthorized("Invalid cron credentials"));
  next();
};

const toHttp = (err: unknown) => (err instanceof ProviderError && err.status === 400 ? HttpError.badRequest(err.message) : err);

export const cronSync = async (_req: Request, res: Response) => {
  try {
    const summary = await runSync({ provider: "auto", resume: true, budgetMs: CRON_BUDGET_MS, jobEstimateMs: JOB_ESTIMATE_MS });
    logger.info(`Cron music sync: ${summary.jobsRun} jobs, +${summary.inserted} new, ${summary.errors.length} errors`);
    res.set("Cache-Control", "no-store").json(summary);
  } catch (err) {
    throw toHttp(err);
  }
};

export const adminSync = async (req: Request, res: Response) => {
  const { provider, maxJobs, moods } = req.body as { provider: ProviderChoice; maxJobs: number; moods?: string[] };
  try {
    const summary = await runSync({ provider, maxJobs, moods, resume: true, budgetMs: CRON_BUDGET_MS, jobEstimateMs: JOB_ESTIMATE_MS });
    res.json(summary);
  } catch (err) {
    throw toHttp(err);
  }
};

export const adminSyncStatus = async (_req: Request, res: Response) => {
  res.json({ providers: providerStatus(), ...(await syncStatus()) });
};
