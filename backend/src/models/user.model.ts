import mongoose, { Schema, HydratedDocument, Model } from "mongoose";

export type Role = "user" | "admin";
export const THEME_IDS = ["neon-noir", "aurora", "solar", "forest", "mono"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export interface IUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  role: Role;
  theme: ThemeId;
  /** Embedded in JWTs; incrementing it revokes every previously issued token. */
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;

const UserSchema = new Schema<IUser>(
  {
    id: { type: String, required: true, unique: true },
    username: { type: String, required: true, unique: true, trim: true, maxlength: 30 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["user", "admin"], default: "user", index: true },
    theme: { type: String, enum: THEME_IDS, default: "neon-noir" },
    tokenVersion: { type: Number, default: 0 },
  },
  { versionKey: false, timestamps: true },
);

export const User: Model<IUser> = (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>("User", UserSchema);
