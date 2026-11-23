import { z } from "zod";
import { slugId } from "./common.js";

export const adminSyncSchema = z
  .object({
    provider: z.enum(["auto", "itunes", "jamendo"]).default("auto"),
    /** Provider queries to run in this request (each returns up to 200 tracks). */
    maxJobs: z.number().int().min(1).max(30).default(10),
    moods: z.array(slugId).max(20).optional(),
  })
  .strict();
