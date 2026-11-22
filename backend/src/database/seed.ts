import bcrypt from "bcryptjs";
import type { Model, QueryFilter } from "mongoose";
import { env, isProd } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { Artist, Like, Mood, Playlist, Song, User } from "../models/index.js";
import { BCRYPT_ROUNDS, CASE_INSENSITIVE } from "../utils/helpers.js";
import {
  DEMO_FAVORITES_PLAYLIST,
  DEMO_LIKED_SONG_IDS,
  DEMO_PASSWORD,
  DEMO_USER,
  DEV_ADMIN,
  SEED_ARTISTS,
  SEED_MOODS,
  SEED_PLAYLISTS,
  SEED_SONGS,
} from "./seedData.js";

export interface SeedOptions {
  demo?: boolean;
  adminEmail?: string;
  adminPassword?: string;
  adminUsername?: string;
  allowDevAdmin?: boolean;
}

/** Inserts documents whose `id` is not present yet (never updates or deletes). */
const insertMissing = async <T extends { id: string }>(model: Model<T>, docs: readonly (Partial<T> & { id: string })[]) => {
  const existing = await model
    .find({ id: { $in: docs.map((d) => d.id) } } as QueryFilter<T>)
    .select("id")
    .lean<{ id: string }[]>();
  const have = new Set(existing.map((d) => d.id));
  const missing = docs.filter((d) => !have.has(d.id));
  if (missing.length) await model.insertMany(missing);
  return missing.length;
};

/**
 * Idempotent, NON-destructive seeding.
 *
 * - Moods (core taxonomy): inserted when the collection is empty.
 * - Admin: created from ADMIN_EMAIL/ADMIN_PASSWORD when no admin exists
 *   (dev-only fallback credentials outside production).
 * - Demo catalogue (artists, songs, editorial playlists) and the demo listener:
 *   only when SEED_DEMO_DATA is on AND the songs collection is empty.
 * Existing data is never modified or deleted.
 */
export const seedDatabase = async (options: SeedOptions = {}): Promise<void> => {
  const demo = options.demo ?? env.SEED_DEMO_DATA;
  const adminEmail = options.adminEmail ?? env.ADMIN_EMAIL;
  const adminPassword = options.adminPassword ?? env.ADMIN_PASSWORD;
  const adminUsername = options.adminUsername ?? env.ADMIN_USERNAME;
  const allowDevAdmin = options.allowDevAdmin ?? (!isProd && demo);

  try {
    if ((await Mood.countDocuments()) === 0) {
      logger.info("Seeding moods...");
      await insertMissing(Mood, SEED_MOODS);
    }

    if (!(await User.exists({ role: "admin" }))) {
      const email = adminEmail ?? (allowDevAdmin ? DEV_ADMIN.email : undefined);
      const password = adminPassword ?? (allowDevAdmin ? DEV_ADMIN.password : undefined);
      if (email && password) {
        const taken = await User.exists({ $or: [{ email }, { username: adminUsername }] }).collation(CASE_INSENSITIVE);
        if (taken) {
          logger.warn("Admin seed skipped: the configured admin email/username belongs to an existing account");
        } else {
          logger.info(`Seeding admin account ${adminUsername}`);
          await User.create({
            id: "u_admin",
            username: adminUsername,
            email,
            passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
            role: "admin",
          });
        }
      } else {
        logger.warn("No admin account exists. Set ADMIN_EMAIL and ADMIN_PASSWORD to create one.");
      }
    }

    if (demo && (await Song.countDocuments()) === 0) {
      logger.info("Seeding demo catalogue (artists, songs, playlists) and demo listener...");
      await insertMissing(Artist, SEED_ARTISTS);
      await insertMissing(Song, SEED_SONGS);
      await insertMissing(
        Playlist,
        SEED_PLAYLISTS.map((p) => ({ ...p, songIds: [...p.songIds], ownerId: null, isPublic: true })),
      );

      const demoTaken = await User.exists({
        $or: [{ id: DEMO_USER.id }, { email: DEMO_USER.email }, { username: DEMO_USER.username }],
      }).collation(CASE_INSENSITIVE);
      if (!demoTaken) {
        await User.create({ ...DEMO_USER, passwordHash: await bcrypt.hash(DEMO_PASSWORD, BCRYPT_ROUNDS), role: "user" });
        await Like.insertMany(
          DEMO_LIKED_SONG_IDS.map((songId) => ({ userId: DEMO_USER.id, songId })),
          { ordered: false },
        ).catch(() => undefined);
        await insertMissing(Playlist, [{ ...DEMO_FAVORITES_PLAYLIST, songIds: [...DEMO_FAVORITES_PLAYLIST.songIds], ownerId: DEMO_USER.id, isPublic: false }]);
      }
    }

    logger.info("Database initialised");
  } catch (error) {
    // Seeding must never take the API down.
    logger.error("Database seeding failed", error);
  }
};
