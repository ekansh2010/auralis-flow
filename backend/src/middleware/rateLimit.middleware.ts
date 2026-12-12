import rateLimit, { Options } from "express-rate-limit";
import { RequestHandler } from "express";
import { env } from "../config/env.js";

const passthrough: RequestHandler = (_req, _res, next) => next();

const limiter = (options: Partial<Options>): RequestHandler =>
  env.RATE_LIMIT_ENABLED
    ? rateLimit({
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: { error: "Too many requests. Please slow down and try again later." },
        ...options,
      })
    : passthrough;

/** Broad limit for every /api request. */
export const apiLimiter = limiter({ windowMs: 15 * 60 * 1000, limit: 1000 });

/** Brute-force protection for credential endpoints (only failures count). */
export const authLimiter = limiter({ windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true });

/** Write endpoints (likes, playlists, play events). */
export const writeLimiter = limiter({ windowMs: 15 * 60 * 1000, limit: 300 });

/** AI endpoints call a paid model, so they get a much tighter budget. */
export const aiLimiter = limiter({ windowMs: 15 * 60 * 1000, limit: 20 });
