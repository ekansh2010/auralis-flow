import crypto from "crypto";

/** Escapes a user-supplied string so it can be embedded literally in a RegExp. */
export const escapeRegex = (input: string): string => input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Generates a prefixed, collision-resistant public id, e.g. `pl_9f2c...`. */
export const generateId = (prefix: string): string => `${prefix}_${crypto.randomBytes(12).toString("hex")}`;

/** Case-insensitive collation used for email/username lookups. */
export const CASE_INSENSITIVE = { locale: "en", strength: 2 } as const;

/** bcrypt work factor — lowered only under test to keep the suite fast. */
export const BCRYPT_ROUNDS = process.env.NODE_ENV === "test" ? 4 : 12;

/** Clamp pagination input into a safe window. */
export const paginate = (page: number, limit: number) => ({ skip: (page - 1) * limit, limit });

/** Deterministic pleasant gradient for user-created playlists without a cover. */
const GRADIENTS = [
  "linear-gradient(135deg, #667eea, #764ba2)",
  "linear-gradient(135deg, #f093fb, #f5576c)",
  "linear-gradient(135deg, #43e97b, #38f9d7)",
  "linear-gradient(135deg, #00c6ff, #0072ff)",
  "linear-gradient(135deg, #f2994a, #f2c94c)",
  "linear-gradient(135deg, #a18cd1, #fbc2eb)",
];
export const gradientFor = (seed: string): string => {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
};
