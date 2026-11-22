/**
 * Demo catalogue — the data the original frontend hard-coded in
 * `src/data/mockData.ts`, normalised for the database (songs reference
 * artists by id; a song's moods are the union of its own tags and the
 * mood lists that referenced it).
 */

export const SEED_ARTISTS = [
  { id: "a1", name: "Neon Pulse", genre: "Electronic", avatarGradient: "linear-gradient(135deg, #00c6ff, #0072ff)", monthlyListeners: 8293847 },
  { id: "a2", name: "Luna Wave", genre: "Ambient", avatarGradient: "linear-gradient(135deg, #667eea, #764ba2)", monthlyListeners: 5192384 },
  { id: "a3", name: "Chrome Saints", genre: "Synthwave", avatarGradient: "linear-gradient(135deg, #f093fb, #f5576c)", monthlyListeners: 6847291 },
  { id: "a4", name: "Moss Theory", genre: "Lo-fi", avatarGradient: "linear-gradient(135deg, #11998e, #38ef7d)", monthlyListeners: 3291048 },
  { id: "a5", name: "Pixel Ghost", genre: "Indie Electronic", avatarGradient: "linear-gradient(135deg, #fc5c7d, #6a82fb)", monthlyListeners: 4103847 },
  { id: "a6", name: "Amber Skies", genre: "Chillhop", avatarGradient: "linear-gradient(135deg, #f2994a, #f2c94c)", monthlyListeners: 4847293 },
  { id: "a7", name: "Void Architect", genre: "Dark Ambient", avatarGradient: "linear-gradient(135deg, #232526, #414345)", monthlyListeners: 1829384 },
  { id: "a8", name: "Ghost Protocol", genre: "Trip-hop", avatarGradient: "linear-gradient(135deg, #3a1c71, #d76d77)", monthlyListeners: 2193847 },
];

export const SEED_MOODS = [
  { id: "happy", name: "Happy", emoji: "😊", description: "Uplifting & joyful vibes", gradient: "linear-gradient(135deg, #f2994a, #f2c94c)", order: 1 },
  { id: "focus", name: "Focus", emoji: "🎯", description: "Deep concentration mode", gradient: "linear-gradient(135deg, #0f0c29, #302b63)", order: 2 },
  { id: "calm", name: "Calm", emoji: "🌊", description: "Peaceful & relaxing sounds", gradient: "linear-gradient(135deg, #667eea, #764ba2)", order: 3 },
  { id: "energetic", name: "Energetic", emoji: "⚡", description: "High energy & powerful beats", gradient: "linear-gradient(135deg, #f5576c, #ff0844)", order: 4 },
  { id: "nostalgic", name: "Nostalgic", emoji: "💭", description: "Memories & warm feelings", gradient: "linear-gradient(135deg, #a18cd1, #fbc2eb)", order: 5 },
];

const MOOD_SONG_IDS: Record<string, string[]> = {
  happy: ["3", "7", "9", "10", "12", "15", "17", "18"],
  focus: ["1", "4", "6", "8", "14", "15", "16"],
  calm: ["2", "4", "5", "7", "9", "12", "13", "17"],
  energetic: ["1", "3", "6", "10", "14", "18"],
  nostalgic: ["2", "5", "8", "11", "13", "16"],
};

const RAW_SONGS = [
  { id: "1", title: "Midnight Circuit", artistId: "a1", album: "Digital Dreams", duration: 234, coverGradient: "linear-gradient(135deg, #0f0c29, #302b63, #24243e)", genre: "Electronic", moods: ["energetic", "focus"], plays: 2847291, year: 2024 },
  { id: "2", title: "Velvet Horizon", artistId: "a2", album: "Ethereal Spaces", duration: 198, coverGradient: "linear-gradient(135deg, #667eea, #764ba2)", genre: "Ambient", moods: ["calm", "nostalgic"], plays: 1923847, year: 2024 },
  { id: "3", title: "Solar Flare", artistId: "a3", album: "Supernova", duration: 267, coverGradient: "linear-gradient(135deg, #f093fb, #f5576c)", genre: "Synthwave", moods: ["energetic", "happy"], plays: 3291048, year: 2023 },
  { id: "4", title: "Deep Forest", artistId: "a4", album: "Canopy", duration: 312, coverGradient: "linear-gradient(135deg, #11998e, #38ef7d)", genre: "Lo-fi", moods: ["calm", "focus"], plays: 982371, year: 2024 },
  { id: "5", title: "Retrograde", artistId: "a5", album: "Memory Leak", duration: 245, coverGradient: "linear-gradient(135deg, #fc5c7d, #6a82fb)", genre: "Indie Electronic", moods: ["nostalgic", "calm"], plays: 1573920, year: 2023 },
  { id: "6", title: "Neon Rain", artistId: "a1", album: "Digital Dreams", duration: 289, coverGradient: "linear-gradient(135deg, #00c6ff, #0072ff)", genre: "Electronic", moods: ["focus", "energetic"], plays: 2103847, year: 2024 },
  { id: "7", title: "Golden Hour", artistId: "a6", album: "Warmth", duration: 223, coverGradient: "linear-gradient(135deg, #f2994a, #f2c94c)", genre: "Chillhop", moods: ["happy", "calm"], plays: 1847293, year: 2024 },
  { id: "8", title: "Obsidian", artistId: "a7", album: "Dark Matter", duration: 356, coverGradient: "linear-gradient(135deg, #232526, #414345)", genre: "Dark Ambient", moods: ["focus", "nostalgic"], plays: 729384, year: 2023 },
  { id: "9", title: "Crystal Caves", artistId: "a2", album: "Ethereal Spaces", duration: 278, coverGradient: "linear-gradient(135deg, #a18cd1, #fbc2eb)", genre: "Ambient", moods: ["calm", "happy"], plays: 1293847, year: 2024 },
  { id: "10", title: "Turbo Drift", artistId: "a3", album: "Supernova", duration: 203, coverGradient: "linear-gradient(135deg, #ff0844, #ffb199)", genre: "Synthwave", moods: ["energetic", "happy"], plays: 2847192, year: 2023 },
  { id: "11", title: "Whisper Network", artistId: "a8", album: "Static", duration: 341, coverGradient: "linear-gradient(135deg, #3a1c71, #d76d77, #ffaf7b)", genre: "Trip-hop", moods: ["nostalgic", "focus"], plays: 893742, year: 2024 },
  { id: "12", title: "Cloudbreak", artistId: "a6", album: "Warmth", duration: 256, coverGradient: "linear-gradient(135deg, #74ebd5, #ACB6E5)", genre: "Chillhop", moods: ["calm", "happy"], plays: 1647283, year: 2024 },
  { id: "13", title: "Binary Sunset", artistId: "a5", album: "Memory Leak", duration: 298, coverGradient: "linear-gradient(135deg, #ee9ca7, #ffdde1)", genre: "Indie Electronic", moods: ["nostalgic", "calm"], plays: 1382947, year: 2023 },
  { id: "14", title: "Momentum", artistId: "a7", album: "Dark Matter", duration: 267, coverGradient: "linear-gradient(135deg, #4b6cb7, #182848)", genre: "Dark Ambient", moods: ["energetic", "focus"], plays: 647291, year: 2023 },
  { id: "15", title: "Daylight Protocol", artistId: "a4", album: "Canopy", duration: 234, coverGradient: "linear-gradient(135deg, #56ab2f, #a8e063)", genre: "Lo-fi", moods: ["happy", "focus"], plays: 1103842, year: 2024 },
  { id: "16", title: "Phantom Frequency", artistId: "a8", album: "Static", duration: 312, coverGradient: "linear-gradient(135deg, #2c3e50, #3498db)", genre: "Trip-hop", moods: ["focus", "nostalgic"], plays: 784293, year: 2024 },
  { id: "17", title: "Aurora Borealis", artistId: "a2", album: "Northern Lights", duration: 389, coverGradient: "linear-gradient(135deg, #43e97b, #38f9d7)", genre: "Ambient", moods: ["calm", "happy"], plays: 2193847, year: 2024 },
  { id: "18", title: "Voltage", artistId: "a1", album: "Circuit Board", duration: 215, coverGradient: "linear-gradient(135deg, #fa709a, #fee140)", genre: "Electronic", moods: ["energetic", "happy"], plays: 3847291, year: 2024 },
];

export const SEED_SONGS = RAW_SONGS.map((s) => {
  const fromMoodLists = Object.entries(MOOD_SONG_IDS)
    .filter(([, ids]) => ids.includes(s.id))
    .map(([mood]) => mood);
  return { ...s, moods: [...new Set([...s.moods, ...fromMoodLists])] };
});

/** Editorial playlists (ownerId null) visible to everyone. */
export const SEED_PLAYLISTS = [
  { id: "p1", name: "Late Night Coding", description: "Focus-driven beats for deep work sessions", coverGradient: "linear-gradient(135deg, #0f0c29, #302b63)", songIds: ["1", "4", "6", "8", "14", "16"], type: "auto", mood: "focus" },
  { id: "p2", name: "Solar Vibes", description: "Uplifting tracks to brighten your day", coverGradient: "linear-gradient(135deg, #f2994a, #f2c94c)", songIds: ["3", "7", "10", "12", "15", "18"], type: "auto", mood: "happy" },
  { id: "p3", name: "Dreamscape", description: "Float away with ethereal soundscapes", coverGradient: "linear-gradient(135deg, #667eea, #764ba2)", songIds: ["2", "5", "9", "13", "17"], type: "auto", mood: "calm" },
  { id: "p4", name: "Electric Rush", description: "High energy electronic for maximum momentum", coverGradient: "linear-gradient(135deg, #f093fb, #f5576c)", songIds: ["1", "3", "6", "10", "14", "18"], type: "auto", mood: "energetic" },
  { id: "p5", name: "Memory Lane", description: "Nostalgic melodies that take you back", coverGradient: "linear-gradient(135deg, #ee9ca7, #ffdde1)", songIds: ["2", "5", "8", "11", "13", "16"], type: "auto", mood: "nostalgic" },
] as const;

/** Demo listener account so the deployed app has a personalised experience out of the box. */
export const DEMO_USER = { id: "u_demo", username: "demo_listener", email: "demo@aurolis.app" };
export const DEMO_PASSWORD = "listen1234";
export const DEMO_LIKED_SONG_IDS = ["1", "3", "5", "7", "9", "11", "13", "15", "17", "18"];
export const DEMO_FAVORITES_PLAYLIST = {
  id: "p6",
  name: "My Favorites",
  description: "Your most loved tracks",
  coverGradient: "linear-gradient(135deg, #43e97b, #38f9d7)",
  songIds: DEMO_LIKED_SONG_IDS,
  type: "manual",
} as const;

/** Development-only fallback admin (never used in production). */
export const DEV_ADMIN = { email: "admin@aurolis.local", password: "admin12345" };
