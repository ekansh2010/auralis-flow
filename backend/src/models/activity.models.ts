import mongoose, { Schema, Model } from "mongoose";

export interface ILike {
  userId: string;
  songId: string;
  createdAt: Date;
}

const LikeSchema = new Schema<ILike>(
  {
    userId: { type: String, required: true },
    songId: { type: String, required: true, index: true },
  },
  { versionKey: false, timestamps: { createdAt: true, updatedAt: false } },
);
LikeSchema.index({ userId: 1, songId: 1 }, { unique: true });
LikeSchema.index({ userId: 1, createdAt: -1 });

export const Like: Model<ILike> = (mongoose.models.Like as Model<ILike>) || mongoose.model<ILike>("Like", LikeSchema);

export interface IPlay {
  userId: string;
  songId: string;
  playedAt: Date;
}

const PlaySchema = new Schema<IPlay>(
  {
    userId: { type: String, required: true },
    songId: { type: String, required: true },
    playedAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false },
);
PlaySchema.index({ userId: 1, playedAt: -1 });

export const Play: Model<IPlay> = (mongoose.models.Play as Model<IPlay>) || mongoose.model<IPlay>("Play", PlaySchema);
