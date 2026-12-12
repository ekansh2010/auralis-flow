import { z } from "zod";

/** ~3 MB of base64 (≈2.2 MB image). The client downscales photos to 1280px JPEG first. */
const MAX_IMAGE_BASE64 = 3_000_000;

export const vibeSchema = z
  .object({
    text: z.string().trim().max(300).optional(),
    image: z.string().max(MAX_IMAGE_BASE64, "That image is too large.").regex(/^[A-Za-z0-9+/=]+$/, "Image must be base64.").optional(),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]).optional(),
  })
  .refine((b) => Boolean(b.text) || Boolean(b.image), { message: "Add a photo or describe the moment." })
  .refine((b) => !b.image || Boolean(b.mimeType), { message: "mimeType is required with an image." });
