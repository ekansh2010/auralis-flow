import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const booleanFromEnv = (fallback: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === "" ? fallback : ["1", "true", "yes", "on"].includes(v.toLowerCase())));

export const DEV_JWT_SECRET = "dev-only-insecure-jwt-secret-change-me";
const KNOWN_WEAK_SECRETS = new Set([DEV_JWT_SECRET, "secret", "changeme", "jwt_secret"]);
const MIN_PROD_SECRET_LENGTH = 32;

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/aurolis"),
  JWT_SECRET: z.string().min(1).default(DEV_JWT_SECRET),
  JWT_EXPIRES_IN: z.string().default("7d"),
  FRONTEND_URL: z.string().url().default("http://localhost:8080"),
  CORS_ORIGIN: z.string().optional(),
  ADMIN_USERNAME: z.string().min(3).max(30).default("aurolis_admin"),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  SEED_DEMO_DATA: z.string().optional(),
  RATE_LIMIT_ENABLED: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).optional(),
});

export type Env = Omit<z.infer<typeof EnvSchema>, "SEED_DEMO_DATA" | "RATE_LIMIT_ENABLED" | "LOG_LEVEL"> & {
  SEED_DEMO_DATA: boolean;
  RATE_LIMIT_ENABLED: boolean;
  LOG_LEVEL: "debug" | "info" | "warn" | "error" | "silent";
};

/**
 * Parses and validates an environment object. Fails fast in production when
 * critical secrets are missing or left at insecure defaults.
 */
export const loadEnv = (source: NodeJS.ProcessEnv = process.env): Env => {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const raw = parsed.data;
  const isProduction = raw.NODE_ENV === "production";
  const isTesting = raw.NODE_ENV === "test";

  const env: Env = {
    ...raw,
    SEED_DEMO_DATA: booleanFromEnv(!isProduction).parse(raw.SEED_DEMO_DATA),
    RATE_LIMIT_ENABLED: booleanFromEnv(!isTesting).parse(raw.RATE_LIMIT_ENABLED),
    LOG_LEVEL: raw.LOG_LEVEL ?? (isTesting ? "silent" : "info"),
  };

  if (isProduction) {
    if (!source.MONGODB_URI) throw new Error("MONGODB_URI must be set in production");
    if (!source.JWT_SECRET || KNOWN_WEAK_SECRETS.has(env.JWT_SECRET) || env.JWT_SECRET.length < MIN_PROD_SECRET_LENGTH) {
      throw new Error(`JWT_SECRET must be a strong, unique value of at least ${MIN_PROD_SECRET_LENGTH} characters in production`);
    }
  }
  return env;
};

export const env: Env = loadEnv();

export const isProd = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
