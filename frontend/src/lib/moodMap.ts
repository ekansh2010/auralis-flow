import type { Mood, Song } from "@/types/music";

/**
 * The Mood Map: every mood is a place on a plane.
 *   x: -1 calm … 1 energetic      y: -1 heavy … 1 bright
 * A point on the plane is a feeling; a line across it is a change of feeling.
 */
export interface Point {
  x: number;
  y: number;
}

const KNOWN: Record<string, Point> = {
  happy: { x: 0.3, y: 0.78 },
  party: { x: 0.82, y: 0.55 },
  energetic: { x: 0.78, y: -0.2 },
  focus: { x: -0.2, y: 0.05 },
  calm: { x: -0.75, y: 0.5 },
  nostalgic: { x: -0.3, y: -0.45 },
  melancholic: { x: -0.72, y: -0.75 },
};

export type Anchor = Pick<Mood, "id" | "name" | "emoji" | "gradient"> & Point;

/** Places moods on the map; moods added later by an admin go around the edge. */
export const toAnchors = (moods: Mood[]): Anchor[] => {
  let extra = 0;
  return moods.map(({ id, name, emoji, gradient }) => {
    const known = KNOWN[id];
    if (known) return { id, name, emoji, gradient, ...known };
    const angle = -Math.PI / 4 + extra++ * 0.9;
    return { id, name, emoji, gradient, x: Math.cos(angle) * 0.85, y: Math.sin(angle) * 0.85 };
  });
};

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n: number) => Math.max(-1, Math.min(1, n));
export const clampPoint = (p: Point): Point => ({ x: clamp(p.x), y: clamp(p.y) });

/** How much of each mood a point contains. Weights sum to 1; traces below 5% are dropped. */
export const moodWeights = (p: Point, anchors: Anchor[]): Record<string, number> => {
  if (anchors.length === 0) return {};
  const raw = anchors.map((a) => ({ id: a.id, w: Math.exp(-((distance(p, a) / 0.45) ** 2)) }));
  const total = raw.reduce((n, r) => n + r.w, 0);
  // Far from everything: fall back to the closest mood.
  if (total < 1e-9) {
    const nearest = anchors.reduce((best, a) => (distance(p, a) < distance(p, best) ? a : best));
    return { [nearest.id]: 1 };
  }
  const kept = raw.filter((r) => r.w / total >= 0.05);
  const sum = kept.reduce((n, r) => n + r.w, 0);
  return Object.fromEntries(kept.map((r) => [r.id, r.w / sum]));
};

/** Strongest moods at a point, for labels such as "62% Calm, 30% Focus". */
export const describePoint = (p: Point, anchors: Anchor[], limit = 3) => {
  const w = moodWeights(p, anchors);
  return anchors
    .filter((a) => w[a.id])
    .map((a) => ({ anchor: a, weight: w[a.id] }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, limit);
};

/** `count` points evenly spaced along a polyline, including both ends. */
export const samplePath = (path: Point[], count: number): Point[] => {
  if (path.length === 0 || count <= 0) return [];
  const lengths = path.slice(1).map((p, i) => distance(path[i], p));
  const total = lengths.reduce((a, b) => a + b, 0);
  if (path.length === 1 || total === 0) return Array.from({ length: count }, () => path[0]);
  if (count === 1) return [path[path.length - 1]];
  return Array.from({ length: count }, (_, i) => {
    let left = (i / (count - 1)) * total;
    let seg = 0;
    while (seg < lengths.length - 1 && left > lengths[seg]) left -= lengths[seg++];
    const t = lengths[seg] === 0 ? 0 : Math.min(1, left / lengths[seg]);
    return {
      x: path[seg].x + (path[seg + 1].x - path[seg].x) * t,
      y: path[seg].y + (path[seg + 1].y - path[seg].y) * t,
    };
  });
};

/** Where a song sits on the map: the middle of its moods. */
export const songPoint = (song: Pick<Song, "moods">, anchors: Anchor[]): Point | null => {
  const own = anchors.filter((a) => song.moods.includes(a.id));
  if (own.length === 0) return null;
  return { x: own.reduce((n, a) => n + a.x, 0) / own.length, y: own.reduce((n, a) => n + a.y, 0) / own.length };
};

export interface Stop {
  song: Song;
  point: Point;
}

/**
 * Builds a setlist along a path: one song per stop, chosen for how well its moods match
 * that spot. Songs never repeat, and nearby stops avoid the same artist when they can.
 */
export const buildSetlist = (
  path: Point[],
  songs: Song[],
  anchors: Anchor[],
  count: number,
  random: () => number = Math.random,
): Stop[] => {
  const pool = [...new Map(songs.filter((s) => s.audioUrl).map((s) => [s.id, s])).values()];
  const used = new Set<string>();
  const stops: Stop[] = [];
  for (const point of samplePath(path, Math.min(count, pool.length))) {
    const weights = moodWeights(point, anchors);
    const recentArtists = stops.slice(-3).map((s) => s.song.artistId);
    let best: Song | null = null;
    let bestScore = -Infinity;
    for (const song of pool) {
      if (used.has(song.id)) continue;
      const matched = song.moods.reduce((n, m) => n + (weights[m] ?? 0), 0);
      // Songs tagged with many moods shouldn't win everywhere just by covering more of them.
      const fit = matched / Math.sqrt(Math.max(1, song.moods.length));
      const score = fit + random() * 0.15 - (recentArtists.includes(song.artistId) ? 0.5 : 0);
      if (score > bestScore) {
        best = song;
        bestScore = score;
      }
    }
    if (!best) break;
    used.add(best.id);
    stops.push({ song: best, point });
  }
  return stops;
};

export interface Journey {
  id: string;
  name: string;
  hint: string;
  path: Point[];
}

/** Ready-made journeys for people who would rather tap than draw. */
export const JOURNEYS: Journey[] = [
  { id: "unwind", name: "Unwind", hint: "Wired to calm", path: [{ x: 0.75, y: -0.1 }, { x: 0, y: 0.2 }, { x: -0.75, y: 0.5 }] },
  { id: "lift", name: "Lift me up", hint: "Low to happy", path: [{ x: -0.7, y: -0.7 }, { x: -0.2, y: 0.05 }, { x: 0.32, y: 0.75 }] },
  { id: "ignite", name: "Ignite", hint: "Focused to party", path: [{ x: -0.2, y: 0.05 }, { x: 0.4, y: -0.05 }, { x: 0.82, y: 0.55 }] },
  { id: "rewind", name: "Rewind", hint: "Bright to nostalgic", path: [{ x: 0.3, y: 0.75 }, { x: -0.05, y: 0.1 }, { x: -0.3, y: -0.5 }] },
];

/* ---------- Aura: what a listener's songs say about them ---------- */

export interface Aura {
  title: string;
  point: Point;
  shares: { anchor: Anchor; share: number }[];
}

const auraTitle = ({ x, y }: Point): string => {
  if (Math.hypot(x, y) < 0.2) return "The Balancer";
  if (x >= 0) return y >= 0 ? "The Spark" : "The Storm";
  return y >= 0 ? "The Tide" : "The Midnight Drifter";
};

export const buildAura = (songs: Pick<Song, "moods">[], anchors: Anchor[]): Aura | null => {
  const counts = new Map<string, number>();
  for (const s of songs) for (const m of s.moods) counts.set(m, (counts.get(m) ?? 0) + 1 / s.moods.length);
  const present = anchors.map((anchor) => ({ anchor, n: counts.get(anchor.id) ?? 0 })).filter((a) => a.n > 0);
  const total = present.reduce((sum, a) => sum + a.n, 0);
  if (total === 0) return null;
  const shares = present.map(({ anchor, n }) => ({ anchor, share: n / total })).sort((a, b) => b.share - a.share);
  const point = {
    x: shares.reduce((n, s) => n + s.anchor.x * s.share, 0),
    y: shares.reduce((n, s) => n + s.anchor.y * s.share, 0),
  };
  return { title: auraTitle(point), point, shares };
};

/** A mood's accent colour, taken from its gradient. */
export const moodColor = (gradient: string): string => {
  const found = gradient.match(/#[0-9a-f]{3,8}/gi) ?? [];
  return found[found.length - 1] ?? "#00d68f";
};
