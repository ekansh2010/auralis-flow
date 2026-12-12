/**
 * Vibe Match: turn a photo and/or a sentence into a playlist.
 *
 * 1. readVibe(): Gemini looks at the image/text and maps it onto Aurolis's own mood taxonomy
 *    (weighted), plus energy, genres from the live catalogue, keywords and a colour palette.
 * 2. scoreSongs(): a deterministic ranker scores catalogue songs against that vibe and keeps
 *    the mix varied (max 2 songs per artist). No model call, so it is fast and unit-testable.
 */
import { Song, type ISong } from "../models/index.js";
import { MOOD_DEFINITIONS } from "../music/moods.js";
import { generateJSON, type GeminiPart } from "./ai/gemini.js";
import { serializeSongs, visibleSongFilter } from "./song.service.js";

const MOOD_IDS = MOOD_DEFINITIONS.map((m) => m.id);
const ENERGY_BY_MOOD: Record<string, number> = { calm: 0.2, focus: 0.3, melancholic: 0.3, nostalgic: 0.5, happy: 0.7, energetic: 0.9, party: 0.95 };

export interface Vibe {
  title: string;
  description: string;
  seen: string;
  moods: { id: string; weight: number }[];
  energy: number;
  genres: string[];
  keywords: string[];
  palette: string[];
}

const VIBE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "A short, evocative playlist name (2-5 words), no emoji, no quotes." },
    description: { type: "string", description: "One sentence on the feeling this playlist is for." },
    seen: { type: "string", description: "What you noticed in the photo or text that set the vibe (under 20 words)." },
    moods: {
      type: "array",
      description: "1-3 moods from the allowed list, strongest first. Weights sum to about 1.",
      items: {
        type: "object",
        properties: { id: { type: "string", enum: MOOD_IDS }, weight: { type: "number" } },
        required: ["id", "weight"],
      },
    },
    energy: { type: "number", description: "0 = very still and quiet, 1 = maximum intensity." },
    genres: { type: "array", items: { type: "string" }, description: "0-4 genres, chosen ONLY from the provided catalogue genres." },
    keywords: { type: "array", items: { type: "string" }, description: "3-8 lowercase musical descriptors, e.g. acoustic, rainy, synth, lofi." },
    palette: { type: "array", items: { type: "string" }, description: "3 hex colours (#rrggbb) that capture the image or mood." },
  },
  required: ["title", "description", "seen", "moods", "energy", "genres", "keywords", "palette"],
};

const HEX = /^#[0-9a-f]{6}$/i;
const clamp01 = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0.5));

/** Normalises whatever the model returned into a safe, well-formed Vibe. */
export function sanitizeVibe(raw: Partial<Vibe>, knownGenres: string[]): Vibe {
  const genreByLower = new Map(knownGenres.map((g) => [g.toLowerCase(), g]));
  const moods = (raw.moods ?? []).filter((m) => MOOD_IDS.includes(m.id)).slice(0, 3);
  const total = moods.reduce((s, m) => s + Math.max(0, m.weight || 0), 0) || 1;
  const palette = (raw.palette ?? []).filter((c) => HEX.test(c)).slice(0, 3);
  return {
    title: String(raw.title ?? "Your Vibe").replace(/["“”]/g, "").slice(0, 48) || "Your Vibe",
    description: String(raw.description ?? "").slice(0, 200),
    seen: String(raw.seen ?? "").slice(0, 160),
    moods: (moods.length ? moods : [{ id: "calm", weight: 1 }]).map((m) => ({ id: m.id, weight: Math.round((Math.max(0, m.weight || 0) / total) * 100) / 100 })),
    energy: clamp01(raw.energy ?? 0.5),
    genres: [...new Set((raw.genres ?? []).map((g) => genreByLower.get(String(g).toLowerCase())).filter((g): g is string => Boolean(g)))].slice(0, 4),
    keywords: [...new Set((raw.keywords ?? []).map((k) => String(k).toLowerCase().trim()).filter((k) => k && k.length <= 24))].slice(0, 8),
    palette: palette.length === 3 ? palette : ["#4f46e5", "#7c3aed", "#db2777"],
  };
}

export async function readVibe(input: { text?: string; image?: string; mimeType?: string }): Promise<Vibe> {
  const knownGenres = (await Song.distinct("genre", await visibleSongFilter())).filter(Boolean).slice(0, 80) as string[];
  const parts: GeminiPart[] = [];
  if (input.image && input.mimeType) parts.push({ inlineData: { mimeType: input.mimeType, data: input.image } });
  parts.push({
    text: [
      input.text ? `The listener says: "${input.text}"` : "The listener shared only this photo.",
      `Allowed moods: ${MOOD_DEFINITIONS.map((m) => `${m.id} (${m.description})`).join("; ")}.`,
      `Catalogue genres: ${knownGenres.join(", ") || "any"}.`,
    ].join("\n"),
  });

  const raw = await generateJSON<Partial<Vibe>>({
    system:
      "You are the music curator inside Aurolis, a mood-first music app. Read the feeling of a photo and/or a short " +
      "description (light, colour, setting, weather, activity, expressions) and translate it into music. " +
      "Never identify or guess who a person is; describe only the scene and mood. Keep titles fresh and specific.",
    parts,
    schema: VIBE_SCHEMA,
    temperature: 0.7,
  });
  return sanitizeVibe(raw, knownGenres);
}

type Scorable = Pick<ISong, "id" | "artistId" | "genre" | "moods" | "tags" | "title" | "sourceRank" | "popularity" | "plays">;

export interface ScoredSong {
  id: string;
  score: number;
  reasons: string[];
}

/** Ranks songs against a vibe. Pure function: same input, same output. */
export function scoreSongs(songs: Scorable[], vibe: Vibe, limit = 25, perArtist = 2): ScoredSong[] {
  const moodName = new Map(MOOD_DEFINITIONS.map((m) => [m.id, m.name]));
  const genres = new Set(vibe.genres.map((g) => g.toLowerCase()));
  const maxPopularity = Math.max(1, ...songs.map((s) => s.popularity || 0));

  const scored = songs.map((song) => {
    const reasons: string[] = [];
    let score = 0;

    const moodHits = vibe.moods.filter((m) => song.moods?.includes(m.id));
    for (const m of moodHits) score += 3 * m.weight;
    if (moodHits[0]) reasons.push(moodName.get(moodHits[0].id) ?? moodHits[0].id);

    // Energy fit: how close the song's mood energy is to the vibe's energy.
    const songEnergy = song.moods?.length ? song.moods.reduce((s, m) => s + (ENERGY_BY_MOOD[m] ?? 0.5), 0) / song.moods.length : 0.5;
    score += 1 - Math.abs(songEnergy - vibe.energy);

    if (genres.has((song.genre || "").toLowerCase())) {
      score += 1.5;
      reasons.push(song.genre);
    }

    const haystack = `${song.title} ${song.genre} ${(song.tags ?? []).join(" ")}`.toLowerCase();
    const words = vibe.keywords.filter((k) => haystack.includes(k));
    score += Math.min(words.length, 3) * 0.5;
    if (words[0] && !reasons.includes(words[0])) reasons.push(words[0]);

    score += 0.3 * ((song.popularity || 0) / maxPopularity) + 0.05 * (song.sourceRank || 0);
    return { id: song.id, artistId: song.artistId, score: Math.round(score * 1000) / 1000, reasons };
  });

  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const perArtistCount = new Map<string, number>();
  const picked: ScoredSong[] = [];
  for (const s of scored) {
    const n = perArtistCount.get(s.artistId) ?? 0;
    if (n >= perArtist) continue;
    perArtistCount.set(s.artistId, n + 1);
    picked.push({ id: s.id, score: s.score, reasons: s.reasons });
    if (picked.length >= limit) break;
  }
  return picked;
}

export async function buildVibeMix(vibe: Vibe, limit = 25) {
  const base = await visibleSongFilter();
  const moodIds = vibe.moods.map((m) => m.id);
  const candidates = await Song.find({ ...base, $or: [{ moods: { $in: moodIds } }, ...(vibe.genres.length ? [{ genre: { $in: vibe.genres } }] : [])] })
    .sort({ sourceRank: -1, popularity: -1 })
    .limit(600)
    .lean();
  const ranked = scoreSongs(candidates, vibe, limit);
  const byId = new Map(candidates.map((s) => [s.id, s]));
  const songs = await serializeSongs(ranked.map((r) => byId.get(r.id)!));
  const reasons = Object.fromEntries(ranked.map((r) => [r.id, r.reasons]));
  return songs.map((s) => ({ ...s, reasons: reasons[s.id] ?? [] }));
}
