import { z } from "zod";
import { cssGradient } from "./common.js";

export const playlistQuery = z.object({
  scope: z.enum(["all", "mine", "editorial"]).default("all"),
});

export const createPlaylistSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(80),
    description: z.string().trim().max(300).default(""),
    coverGradient: cssGradient.optional(),
    songIds: z.array(z.string().trim().min(1).max(100)).max(500).default([]),
    isPublic: z.boolean().default(false),
    // Admin-only fields for editorial playlists.
    editorial: z.boolean().default(false),
    type: z.enum(["manual", "auto", "mood"]).optional(),
    mood: z.string().trim().max(60).optional(),
  })
  .strict();

export const updatePlaylistSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(300),
    coverGradient: cssGradient,
    songIds: z.array(z.string().trim().min(1).max(100)).max(500),
    isPublic: z.boolean(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export const addSongSchema = z.object({ songId: z.string().trim().min(1).max(100) }).strict();
