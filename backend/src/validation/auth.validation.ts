import { z } from "zod";
import { THEME_IDS } from "../models/user.model.js";

const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Password must contain at least one letter and one number");

const username = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters")
  .max(30, "Username must be at most 30 characters")
  .regex(/^[a-zA-Z0-9_.-]+$/, "Username may only contain letters, numbers, '.', '-' and '_'");

const email = z.string().trim().toLowerCase().email("A valid email is required").max(254);

export const registerSchema = z.object({ username, email, password }).strict();

export const loginSchema = z.object({ email, password: z.string().min(1, "Password is required").max(128) }).strict();

export const updateProfileSchema = z
  .object({ username: username.optional(), theme: z.enum(THEME_IDS).optional() })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1).max(128), newPassword: password })
  .strict()
  .refine((v) => v.currentPassword !== v.newPassword, { message: "New password must differ from the current one", path: ["newPassword"] });
