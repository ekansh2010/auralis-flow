/**
 * Mood taxonomy ↔ provider vocabulary.
 *
 * Aurolis is mood-driven, so every mood maps to:
 * - Jamendo `fuzzytags` (matched against Jamendo's genre/mood tags),
 * - iTunes search terms (iTunes has no mood tags, so curated queries stand in), and
 * - keywords used to infer moods from a track's genre/tags (search results, cross-tagging).
 */

export interface MoodDefinition {
  id: string;
  name: string;
  emoji: string;
  description: string;
  gradient: string;
  order: number;
  jamendoTags: string[];
  itunesTerms: string[];
  keywords: string[];
}

export const MOOD_DEFINITIONS: MoodDefinition[] = [
  {
    id: "happy",
    name: "Happy",
    emoji: "😊",
    description: "Uplifting & joyful vibes",
    gradient: "linear-gradient(135deg, #f2994a, #f2c94c)",
    order: 1,
    jamendoTags: ["happy", "upbeat", "positive", "pop"],
    itunesTerms: ["feel good pop", "happy songs", "sunshine pop", "upbeat indie pop"],
    keywords: ["happy", "upbeat", "positive", "feel good", "sunny", "pop", "reggae", "funk", "joy", "cheerful"],
  },
  {
    id: "focus",
    name: "Focus",
    emoji: "🎯",
    description: "Deep concentration mode",
    gradient: "linear-gradient(135deg, #0f0c29, #302b63)",
    order: 2,
    jamendoTags: ["ambient", "instrumental", "piano", "minimal"],
    itunesTerms: ["lofi study beats", "ambient instrumental", "study piano", "classical focus"],
    keywords: ["ambient", "instrumental", "classical", "piano", "lofi", "lo-fi", "study", "focus", "minimal", "soundtrack", "score"],
  },
  {
    id: "calm",
    name: "Calm",
    emoji: "🌊",
    description: "Peaceful & relaxing sounds",
    gradient: "linear-gradient(135deg, #667eea, #764ba2)",
    order: 3,
    jamendoTags: ["chillout", "relaxing", "calm", "acoustic", "lounge"],
    itunesTerms: ["chillout", "acoustic chill", "relaxing music", "jazz lounge"],
    keywords: ["chill", "chillout", "relax", "calm", "lounge", "acoustic", "easy listening", "new age", "soft", "peaceful", "jazz"],
  },
  {
    id: "energetic",
    name: "Energetic",
    emoji: "⚡",
    description: "High energy & powerful beats",
    gradient: "linear-gradient(135deg, #f5576c, #ff0844)",
    order: 4,
    jamendoTags: ["energetic", "rock", "electronic", "powerful"],
    itunesTerms: ["workout motivation", "rock anthems", "edm bangers", "drum and bass"],
    keywords: ["energetic", "energy", "rock", "metal", "punk", "edm", "workout", "powerful", "drum and bass", "hard", "action", "electronic"],
  },
  {
    id: "nostalgic",
    name: "Nostalgic",
    emoji: "💭",
    description: "Memories & warm feelings",
    gradient: "linear-gradient(135deg, #a18cd1, #fbc2eb)",
    order: 5,
    jamendoTags: ["retro", "80s", "synthwave", "vintage", "oldies"],
    itunesTerms: ["80s hits", "synthwave", "retro soul", "90s classics"],
    keywords: ["retro", "80s", "90s", "70s", "oldies", "vintage", "synthwave", "nostalgic", "soul", "motown", "classic"],
  },
  {
    id: "melancholic",
    name: "Melancholic",
    emoji: "🌧️",
    description: "Bittersweet & reflective",
    gradient: "linear-gradient(135deg, #2c3e50, #4ca1af)",
    order: 6,
    jamendoTags: ["sad", "melancholic", "emotional", "dark"],
    itunesTerms: ["sad songs", "melancholy indie", "piano ballads"],
    keywords: ["sad", "melancholic", "melancholy", "emotional", "ballad", "blues", "dark", "lonely", "heartbreak"],
  },
  {
    id: "party",
    name: "Party",
    emoji: "🎉",
    description: "Dance floor ready",
    gradient: "linear-gradient(135deg, #ff6a00, #ee0979)",
    order: 7,
    jamendoTags: ["dance", "party", "house", "disco", "funk"],
    itunesTerms: ["dance party hits", "house music", "disco classics", "hip hop party"],
    keywords: ["dance", "party", "house", "disco", "club", "hip-hop", "hip hop", "rap", "latin", "techno", "edm"],
  },
];

export const MOOD_IDS = MOOD_DEFINITIONS.map((m) => m.id);

export const moodDefinition = (id: string): MoodDefinition | undefined => MOOD_DEFINITIONS.find((m) => m.id === id);

/**
 * Infers moods from free-form genre/tag text. Matching is on whole words/phrases so
 * "rap" does not match "trap door" and "pop" does not match "k-pop-ish" noise.
 */
export const inferMoods = (genre: string, tags: readonly string[] = []): string[] => {
  const haystack = ` ${[genre, ...tags]
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9&\-\s]/g, " ")
    .replace(/\s+/g, " ")} `;
  return MOOD_DEFINITIONS.filter((m) => m.keywords.some((k) => haystack.includes(` ${k} `))).map((m) => m.id);
};

/** Popular artists imported from iTunes (keyless mode) together with the moods they fit. */
export const ITUNES_FEATURED_ARTISTS: { name: string; moods: string[] }[] = [
  { name: "Coldplay", moods: ["happy", "nostalgic"] },
  { name: "Dua Lipa", moods: ["party", "happy"] },
  { name: "The Weeknd", moods: ["party", "nostalgic"] },
  { name: "Billie Eilish", moods: ["melancholic", "calm"] },
  { name: "Daft Punk", moods: ["party", "energetic"] },
  { name: "Imagine Dragons", moods: ["energetic"] },
  { name: "Norah Jones", moods: ["calm"] },
  { name: "Hans Zimmer", moods: ["focus"] },
  { name: "Bonobo", moods: ["focus", "calm"] },
  { name: "Arctic Monkeys", moods: ["energetic", "nostalgic"] },
  { name: "Adele", moods: ["melancholic"] },
  { name: "Bruno Mars", moods: ["happy", "party"] },
];
