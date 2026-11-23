import mongoose, { Schema, Model } from "mongoose";

/** Where a catalogue entry came from. "demo" = the original fictional seed data (no audio). */
export const MUSIC_SOURCES = ["demo", "custom", "itunes", "jamendo"] as const;
export type MusicSource = (typeof MUSIC_SOURCES)[number];

/** Listing preference: full-length CC tracks first, then previews, then demo data. */
export const SOURCE_RANK: Record<MusicSource, number> = { jamendo: 3, custom: 2, itunes: 1, demo: 0 };

export interface IArtist {
  id: string;
  name: string;
  genre: string;
  avatarGradient: string;
  monthlyListeners: number;
  source?: MusicSource;
  externalId?: string;
  imageUrl?: string | null;
  externalUrl?: string | null;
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
    source: { type: String, enum: MUSIC_SOURCES },
    externalId: { type: String },
    imageUrl: { type: String, default: null },
    externalUrl: { type: String, default: null },
  },
  { versionKey: false, timestamps: true },
);
ArtistSchema.index({ source: 1, externalId: 1 }, { unique: true, partialFilterExpression: { externalId: { $type: "string" } } });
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
  /** Absent on legacy demo documents (treated as "demo"). */
  source?: MusicSource;
  sourceRank?: number;
  /** Provider track id; unique per source. */
  externalId?: string;
  /** Direct audio URL (full stream for Jamendo, 30 s preview for iTunes). */
  audioUrl?: string | null;
  /** True when audioUrl is only a short preview clip. */
  previewOnly?: boolean;
  /** True when the song has a usable audioUrl. Listings show only playable songs once any exist. */
  playable?: boolean;
  artworkUrl?: string | null;
  artworkThumbUrl?: string | null;
  tags?: string[];
  licenseName?: string | null;
  licenseUrl?: string | null;
  /** Provider page (Apple Music / Jamendo) for attribution and "open in" links. */
  externalUrl?: string | null;
  /** Provider popularity signal (higher = more popular), independent of in-app plays. */
  popularity?: number;
  syncedAt?: Date;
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
    source: { type: String, enum: MUSIC_SOURCES },
    sourceRank: { type: Number, default: 0 },
    externalId: { type: String },
    audioUrl: { type: String, default: null },
    previewOnly: { type: Boolean, default: false },
    playable: { type: Boolean, default: false, index: true },
    artworkUrl: { type: String, default: null },
    artworkThumbUrl: { type: String, default: null },
    tags: { type: [String], default: [] },
    licenseName: { type: String, default: null },
    licenseUrl: { type: String, default: null },
    externalUrl: { type: String, default: null },
    popularity: { type: Number, default: 0 },
    syncedAt: { type: Date },
  },
  { versionKey: false, timestamps: true },
);
SongSchema.index({ source: 1, externalId: 1 }, { unique: true, partialFilterExpression: { externalId: { $type: "string" } } });
SongSchema.index({ playable: 1, moods: 1, sourceRank: -1, popularity: -1 });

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

/** Bookkeeping for the incremental music sync (cron cursor + last result). */
export interface ISyncState {
  id: string;
  cursor: number;
  lastRunAt: Date | null;
  lastResult: unknown;
}

const SyncStateSchema = new Schema<ISyncState>(
  {
    id: { type: String, required: true, unique: true },
    cursor: { type: Number, default: 0 },
    lastRunAt: { type: Date, default: null },
    lastResult: { type: Schema.Types.Mixed, default: null },
  },
  { versionKey: false, timestamps: true },
);

export const SyncState: Model<ISyncState> =
  (mongoose.models.SyncState as Model<ISyncState>) || mongoose.model<ISyncState>("SyncState", SyncStateSchema);
