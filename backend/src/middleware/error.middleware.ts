import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import mongoose from "mongoose";
import { HttpError } from "../utils/httpError.js";
import { logger } from "../utils/logger.js";

/** JSON 404 for unknown API routes (instead of falling through to the SPA). */
export const apiNotFound = (req: Request, _res: Response, next: NextFunction) => {
  // Report the path only: on Vercel the rewrite appends internal query params to originalUrl.
  const pathname = req.originalUrl.split("?")[0];
  next(HttpError.notFound(`Route ${req.method} ${pathname} not found`));
};

const isBodyParserError = (err: unknown): err is { type: string; status: number } =>
  typeof err === "object" && err !== null && "type" in err && "status" in err;

// Express identifies error handlers by arity, so the unused `_next` must stay.
export const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) return;

  if (err instanceof HttpError) {
    return res.status(err.status).json(err.details ? { error: err.message, details: err.details } : { error: err.message });
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    const first = err.issues[0];
    const message = first ? (first.path.length ? `${first.path.join(".")}: ${first.message}` : first.message) : "Invalid request";
    return res.status(400).json({ error: message, details });
  }

  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: err.message });
  }

  if (typeof err === "object" && err !== null && (err as { code?: number }).code === 11000) {
    return res.status(409).json({ error: "Resource already exists" });
  }

  if (isBodyParserError(err)) {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON body" });
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body too large" });
  }

  if (err instanceof Error && (err as Error & { status?: number }).status === 503) {
    return res.status(503).json({ error: "Service temporarily unavailable. Please try again." });
  }

  logger.error(`Unhandled error on ${req.method} ${req.originalUrl}`, err);
  return res.status(500).json({ error: "Internal server error" });
};
