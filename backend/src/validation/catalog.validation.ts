import { z } from "zod";
import { cssGradient, paginationQuery, slugId } from "./common.js";

const currentYear = new Date().getFullYear();

export const SONG_SORTS = ["popular", "newest", "title", "duration"] as const;

export const songQuery = paginationQuery.extend({
  q: z.string().trim().max(100).optional(),
  genre: z.string().trim().max(50).optional(),
  mood: z.string().trim().max(60).optional(),
  artistId: z.string().trim().max(100).optional(),
  sort: z.enum(SONG_SORTS).default("popular"),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

export const artistListQuery = z.object({ limit: z.coerce.number().int().min(1).max(500).optional() });

/** Audio/artwork/provider links must be https (mixed content is blocked by browsers). */
const httpsUrl = z
  .string()
  .trim()
  .max(1000)
  .url()
  .regex(/^https:\/\//, "Must be an https:// URL");

const songFields = {
  title: z.string().trim().min(1).max(150),
  artistId: z.string().trim().min(1).max(100),
  album: z.string().trim().min(1).max(150),
  duration: z.number().int().min(1).max(60 * 60 * 3),
  coverGradient: cssGradient,
  genre: z.string().trim().min(1).max(50),
  moods: z.array(slugId).max(10),
  year: z.number().int().min(1900).max(currentYear + 1),
  audioUrl: httpsUrl.nullable(),
  previewOnly: z.boolean(),
  artworkUrl: httpsUrl.nullable(),
  externalUrl: httpsUrl.nullable(),
  licenseName: z.string().trim().max(60).nullable(),
  licenseUrl: httpsUrl.nullable(),
};

const { audioUrl, previewOnly, artworkUrl, externalUrl, licenseName, licenseUrl, ...requiredSongFields } = songFields;
export const createSongSchema = z
  .object({
    id: slugId.optional(),
    ...requiredSongFields,
    moods: requiredSongFields.moods.default([]),
    audioUrl: audioUrl.optional(),
    previewOnly: previewOnly.optional(),
    artworkUrl: artworkUrl.optional(),
    externalUrl: externalUrl.optional(),
    licenseName: licenseName.optional(),
    licenseUrl: licenseUrl.optional(),
    plays: z.number().int().min(0).default(0),
  })
  .strict();
// Update schemas are built from fields with no .default(): zod 4 applies defaults inside
// .partial(), which would overwrite stored values on every PATCH.
export const updateSongSchema = z
  .object({ ...songFields, plays: z.number().int().min(0) })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

const artistFields = {
  name: z.string().trim().min(1).max(100),
  genre: z.string().trim().min(1).max(50),
  avatarGradient: cssGradient,
  monthlyListeners: z.number().int().min(0),
};
export const createArtistSchema = z
  .object({ id: slugId.optional(), ...artistFields, monthlyListeners: artistFields.monthlyListeners.default(0) })
  .strict();
export const updateArtistSchema = z
  .object(artistFields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

const moodFields = {
  name: z.string().trim().min(1).max(40),
  emoji: z.string().trim().min(1).max(16),
  description: z.string().trim().max(200),
  gradient: cssGradient,
  order: z.number().int().min(0).max(1000),
};
export const createMoodSchema = z
  .object({ id: slugId, ...moodFields, description: moodFields.description.default(""), order: moodFields.order.default(0) })
  .strict();
export const updateMoodSchema = z
  .object(moodFields)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");
