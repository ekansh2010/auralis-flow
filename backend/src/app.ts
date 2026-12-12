import express, { Express, Request, Response, NextFunction } from "express";
import cors, { CorsOptions } from "cors";
import helmet from "helmet";
import compression from "compression";
import fs from "fs";
import path from "path";
import { env, isProd, isTest } from "./config/env.js";
import { connectDb, isDbConnected, waitForDb } from "./database/connection.js";
import authRoutes from "./routes/auth.routes.js";
import songRoutes from "./routes/songs.routes.js";
import playlistRoutes from "./routes/playlists.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import cronRoutes from "./routes/cron.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import { artistRouter, moodRouter, statsRouter } from "./routes/catalog.routes.js";
import { meRouter, recommendationRouter } from "./routes/library.routes.js";
import { apiLimiter } from "./middleware/rateLimit.middleware.js";
import { apiNotFound, errorHandler } from "./middleware/error.middleware.js";
import { logger } from "./utils/logger.js";

export interface AppOptions {
  /** Directory of the built frontend to serve (SPA). Omit to disable. */
  staticDir?: string | null;
  /** Ensure a DB connection before each API request (serverless-friendly). */
  autoConnect?: boolean;
}

export const buildCorsOptions = (corsOrigin: string | undefined = env.CORS_ORIGIN, production = isProd): CorsOptions => {
  if (corsOrigin) {
    const allowed = corsOrigin
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean);
    return { origin: allowed.includes("*") ? true : allowed };
  }
  // Production default: same-origin only (frontend and API share a domain on Vercel).
  return { origin: !production };
};

const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`);
  });
  next();
};

export const createApp = (options: AppOptions = {}): Express => {
  const { staticDir = null, autoConnect = true } = options;
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY); // correct client IPs behind Vercel/NGINX for rate limiting

  app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
  app.use(cors(buildCorsOptions()));
  app.use(compression());
  if (!isTest) app.use(requestLogger);
  // /api/ai/vibe accepts photos, so it parses its own (larger) JSON body in ai.routes.ts.
  const jsonBody = express.json({ limit: "100kb" });
  app.use((req, res, next) => (req.path.startsWith("/api/ai/") ? next() : jsonBody(req, res, next)));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));

  // Health checks (both paths, since Vercel only routes /api/* to the function).
  const health = async (_req: Request, res: Response) => {
    // On a cold serverless instance nothing has connected yet; try once so the
    // probe reports real database reachability instead of "not attempted".
    const db = autoConnect ? await waitForDb() : isDbConnected();
    res
      .status(db ? 200 : 503)
      .set("Cache-Control", "no-store")
      .json({ status: db ? "ok" : "degraded", db: db ? "connected" : "disconnected", time: new Date().toISOString() });
  };
  app.get("/health", health);
  app.get("/api/health", health);

  app.use("/api", apiLimiter);
  if (autoConnect) {
    app.use("/api", async (_req, _res, next) => {
      try {
        await connectDb();
        next();
      } catch (err) {
        logger.error("Database unavailable", err);
        next(Object.assign(new Error("Database unavailable"), { status: 503 }));
      }
    });
  }

  app.use("/api/auth", authRoutes);
  app.use("/api/songs", songRoutes);
  app.use("/api/artists", artistRouter);
  app.use("/api/moods", moodRouter);
  app.use("/api/stats", statsRouter);
  app.use("/api/playlists", playlistRoutes);
  app.use("/api/me", meRouter);
  app.use("/api/recommendations", recommendationRouter);
  app.use("/api/admin", adminRoutes);
  app.use("/api/cron", cronRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api", apiNotFound);

  // Optional SPA hosting for single-server deployments (Docker/Render/Railway).
  if (staticDir && fs.existsSync(path.join(staticDir, "index.html"))) {
    app.use(express.static(staticDir, { index: false, maxAge: isProd ? "1h" : 0 }));
    // "/{*splat}" (optional wildcard) also matches "/" in Express 5; "/*splat" would not.
    app.get("/{*splat}", (_req, res) => res.sendFile(path.join(staticDir, "index.html")));
  }

  app.use(errorHandler);
  return app;
};
