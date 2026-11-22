import { z } from "zod";

/** CSS gradient/colour strings only — blocks url(), expressions and markup when rendered as inline style. */
export const cssGradient = z
  .string()
  .trim()
  .max(300)
  .regex(
    // Only colour stops, angles and rgb()/hsl() functions are allowed inside the gradient — no url(), var(), etc.
    /^(linear|radial|conic)-gradient\((?:[#%,.\sa-zA-Z0-9-]|(?:rgba?|hsla?)\([\d\s.,%/]*\))+\)$|^#[0-9a-fA-F]{3,8}$/,
    "Must be a CSS gradient or hex colour",
  );

export const slugId = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .regex(/^[a-zA-Z0-9_-]+$/, "Only letters, numbers, '-' and '_' are allowed");

export const idParam = z.object({ id: z.string().trim().min(1).max(100) });
export const playlistSongParams = idParam.extend({ songId: z.string().trim().min(1).max(100) });
export const songIdParam = z.object({ songId: z.string().trim().min(1).max(100) });

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
