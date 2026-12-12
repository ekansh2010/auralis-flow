import { Request, Response } from "express";
import { buildVibeMix, readVibe } from "../services/vibe.service.js";
import { HttpError } from "../utils/httpError.js";

/** POST /api/ai/vibe — photo and/or text → AI-read vibe + a playlist from the catalogue. */
export const vibeMatch = async (req: Request, res: Response) => {
  const vibe = await readVibe(req.body as { text?: string; image?: string; mimeType?: string });
  const songs = await buildVibeMix(vibe);
  if (!songs.length) throw new HttpError(404, "No songs in the catalogue match this vibe yet.");
  res.set("Cache-Control", "no-store").json({ vibe, songs });
};
