import mongoose, { Schema, Model } from "mongoose";

export interface IArtist {
  id: string;
  name: string;
  genre: string;
  avatarGradient: string;
  monthlyListeners: number;
  createdAt: Date;
  updatedAt: Date;
}

const ArtistSchema = new Schema<IArtist>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    genre: { type: String, required: true, trim: true, maxlength: 50 },
    avatarGradient: { type: String, required: true, maxlength: 300 },
    monthlyListeners: { type: Number, default: 0, min: 0 },
  },
  { versionKey: false, timestamps: true },
);
ArtistSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const Artist: Model<IArtist> = (mongoose.models.Artist as Model<IArtist>) || mongoose.model<IArtist>("Artist", ArtistSchema);

export interface ISong {
  id: string;
  title: string;
  artistId: string;
  album: string;
  /** Seconds. */
  duration: number;
  coverGradient: string;
  genre: string;
  moods: string[];
  plays: number;
  year: number;
  createdAt: Date;
  updatedAt: Date;
}

const SongSchema = new Schema<ISong>(
  {
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    artistId: { type: String, required: true, index: true },
    album: { type: String, required: true, trim: true, maxlength: 150 },
    duration: { type: Number, required: true, min: 1 },
    coverGradient: { type: String, required: true, maxlength: 300 },
    genre: { type: String, required: true, trim: true, maxlength: 50, index: true },
    moods: { type: [String], default: [], index: true },
    plays: { type: Number, default: 0, min: 0, index: true },
    year: { type: Number, required: true },
  },
  { versionKey: false, timestamps: true },
);

export const Song: Model<ISong> = (mongoose.models.Song as Model<ISong>) || mongoose.model<ISong>("Song", SongSchema);

export interface IMood {
  id: string;
  name: string;
  emoji: string;
  description: string;
  gradient: string;
  order: number;
}

const MoodSchema = new Schema<IMood>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    emoji: { type: String, required: true, maxlength: 16 },
    description: { type: String, default: "", maxlength: 200 },
    gradient: { type: String, required: true, maxlength: 300 },
    order: { type: Number, default: 0 },
  },
  { versionKey: false },
);

export const Mood: Model<IMood> = (mongoose.models.Mood as Model<IMood>) || mongoose.model<IMood>("Mood", MoodSchema);

export type PlaylistType = "manual" | "auto" | "mood";

export interface IPlaylist {
  id: string;
  name: string;
  description: string;
  coverGradient: string;
  songIds: string[];
  type: PlaylistType;
  mood?: string;
  /** null = editorial/system playlist visible to everyone. */
  ownerId: string | null;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PlaylistSchema = new Schema<IPlaylist>(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: "", maxlength: 300 },
    coverGradient: { type: String, required: true, maxlength: 300 },
    songIds: { type: [String], default: [] },
    type: { type: String, enum: ["manual", "auto", "mood"], default: "manual" },
    mood: { type: String },
    ownerId: { type: String, default: null, index: true },
    isPublic: { type: Boolean, default: false },
  },
  { versionKey: false, timestamps: true },
);

export const Playlist: Model<IPlaylist> =
  (mongoose.models.Playlist as Model<IPlaylist>) || mongoose.model<IPlaylist>("Playlist", PlaylistSchema);
