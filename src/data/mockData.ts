export interface Song {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // seconds
  coverGradient: string;
  genre: string;
  mood: string[];
  plays: number;
  liked: boolean;
  year: number;
}

export interface Artist {
  id: string;
  name: string;
  genre: string;
  avatarGradient: string;
  monthlyListeners: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  coverGradient: string;
  songIds: string[];
  type: 'manual' | 'auto' | 'mood';
  mood?: string;
}

export type Mood = {
  id: string;
  name: string;
  emoji: string;
  description: string;
  gradient: string;
  songIds: string[];
};

export const songs: Song[] = [
  { id: '1', title: 'Midnight Circuit', artist: 'Neon Pulse', album: 'Digital Dreams', duration: 234, coverGradient: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)', genre: 'Electronic', mood: ['energetic', 'focus'], plays: 2847291, liked: true, year: 2024 },
  { id: '2', title: 'Velvet Horizon', artist: 'Luna Wave', album: 'Ethereal Spaces', duration: 198, coverGradient: 'linear-gradient(135deg, #667eea, #764ba2)', genre: 'Ambient', mood: ['calm', 'nostalgic'], plays: 1923847, liked: false, year: 2024 },
  { id: '3', title: 'Solar Flare', artist: 'Chrome Saints', album: 'Supernova', duration: 267, coverGradient: 'linear-gradient(135deg, #f093fb, #f5576c)', genre: 'Synthwave', mood: ['energetic', 'happy'], plays: 3291048, liked: true, year: 2023 },
  { id: '4', title: 'Deep Forest', artist: 'Moss Theory', album: 'Canopy', duration: 312, coverGradient: 'linear-gradient(135deg, #11998e, #38ef7d)', genre: 'Lo-fi', mood: ['calm', 'focus'], plays: 982371, liked: false, year: 2024 },
  { id: '5', title: 'Retrograde', artist: 'Pixel Ghost', album: 'Memory Leak', duration: 245, coverGradient: 'linear-gradient(135deg, #fc5c7d, #6a82fb)', genre: 'Indie Electronic', mood: ['nostalgic', 'calm'], plays: 1573920, liked: true, year: 2023 },
  { id: '6', title: 'Neon Rain', artist: 'Neon Pulse', album: 'Digital Dreams', duration: 289, coverGradient: 'linear-gradient(135deg, #00c6ff, #0072ff)', genre: 'Electronic', mood: ['focus', 'energetic'], plays: 2103847, liked: false, year: 2024 },
  { id: '7', title: 'Golden Hour', artist: 'Amber Skies', album: 'Warmth', duration: 223, coverGradient: 'linear-gradient(135deg, #f2994a, #f2c94c)', genre: 'Chillhop', mood: ['happy', 'calm'], plays: 1847293, liked: true, year: 2024 },
  { id: '8', title: 'Obsidian', artist: 'Void Architect', album: 'Dark Matter', duration: 356, coverGradient: 'linear-gradient(135deg, #232526, #414345)', genre: 'Dark Ambient', mood: ['focus', 'nostalgic'], plays: 729384, liked: false, year: 2023 },
  { id: '9', title: 'Crystal Caves', artist: 'Luna Wave', album: 'Ethereal Spaces', duration: 278, coverGradient: 'linear-gradient(135deg, #a18cd1, #fbc2eb)', genre: 'Ambient', mood: ['calm', 'happy'], plays: 1293847, liked: true, year: 2024 },
  { id: '10', title: 'Turbo Drift', artist: 'Chrome Saints', album: 'Supernova', duration: 203, coverGradient: 'linear-gradient(135deg, #ff0844, #ffb199)', genre: 'Synthwave', mood: ['energetic', 'happy'], plays: 2847192, liked: false, year: 2023 },
  { id: '11', title: 'Whisper Network', artist: 'Ghost Protocol', album: 'Static', duration: 341, coverGradient: 'linear-gradient(135deg, #3a1c71, #d76d77, #ffaf7b)', genre: 'Trip-hop', mood: ['nostalgic', 'focus'], plays: 893742, liked: true, year: 2024 },
  { id: '12', title: 'Cloudbreak', artist: 'Amber Skies', album: 'Warmth', duration: 256, coverGradient: 'linear-gradient(135deg, #74ebd5, #ACB6E5)', genre: 'Chillhop', mood: ['calm', 'happy'], plays: 1647283, liked: false, year: 2024 },
  { id: '13', title: 'Binary Sunset', artist: 'Pixel Ghost', album: 'Memory Leak', duration: 298, coverGradient: 'linear-gradient(135deg, #ee9ca7, #ffdde1)', genre: 'Indie Electronic', mood: ['nostalgic', 'calm'], plays: 1382947, liked: true, year: 2023 },
  { id: '14', title: 'Momentum', artist: 'Void Architect', album: 'Dark Matter', duration: 267, coverGradient: 'linear-gradient(135deg, #4b6cb7, #182848)', genre: 'Dark Ambient', mood: ['energetic', 'focus'], plays: 647291, liked: false, year: 2023 },
  { id: '15', title: 'Daylight Protocol', artist: 'Moss Theory', album: 'Canopy', duration: 234, coverGradient: 'linear-gradient(135deg, #56ab2f, #a8e063)', genre: 'Lo-fi', mood: ['happy', 'focus'], plays: 1103842, liked: true, year: 2024 },
  { id: '16', title: 'Phantom Frequency', artist: 'Ghost Protocol', album: 'Static', duration: 312, coverGradient: 'linear-gradient(135deg, #2c3e50, #3498db)', genre: 'Trip-hop', mood: ['focus', 'nostalgic'], plays: 784293, liked: false, year: 2024 },
  { id: '17', title: 'Aurora Borealis', artist: 'Luna Wave', album: 'Northern Lights', duration: 389, coverGradient: 'linear-gradient(135deg, #43e97b, #38f9d7)', genre: 'Ambient', mood: ['calm', 'happy'], plays: 2193847, liked: true, year: 2024 },
  { id: '18', title: 'Voltage', artist: 'Neon Pulse', album: 'Circuit Board', duration: 215, coverGradient: 'linear-gradient(135deg, #fa709a, #fee140)', genre: 'Electronic', mood: ['energetic', 'happy'], plays: 3847291, liked: true, year: 2024 },
];

export const artists: Artist[] = [
  { id: 'a1', name: 'Neon Pulse', genre: 'Electronic', avatarGradient: 'linear-gradient(135deg, #00c6ff, #0072ff)', monthlyListeners: 8293847 },
  { id: 'a2', name: 'Luna Wave', genre: 'Ambient', avatarGradient: 'linear-gradient(135deg, #667eea, #764ba2)', monthlyListeners: 5192384 },
  { id: 'a3', name: 'Chrome Saints', genre: 'Synthwave', avatarGradient: 'linear-gradient(135deg, #f093fb, #f5576c)', monthlyListeners: 6847291 },
  { id: 'a4', name: 'Moss Theory', genre: 'Lo-fi', avatarGradient: 'linear-gradient(135deg, #11998e, #38ef7d)', monthlyListeners: 3291048 },
  { id: 'a5', name: 'Pixel Ghost', genre: 'Indie Electronic', avatarGradient: 'linear-gradient(135deg, #fc5c7d, #6a82fb)', monthlyListeners: 4103847 },
  { id: 'a6', name: 'Amber Skies', genre: 'Chillhop', avatarGradient: 'linear-gradient(135deg, #f2994a, #f2c94c)', monthlyListeners: 4847293 },
  { id: 'a7', name: 'Void Architect', genre: 'Dark Ambient', avatarGradient: 'linear-gradient(135deg, #232526, #414345)', monthlyListeners: 1829384 },
  { id: 'a8', name: 'Ghost Protocol', genre: 'Trip-hop', avatarGradient: 'linear-gradient(135deg, #3a1c71, #d76d77)', monthlyListeners: 2193847 },
];

export const playlists: Playlist[] = [
  { id: 'p1', name: 'Late Night Coding', description: 'Focus-driven beats for deep work sessions', coverGradient: 'linear-gradient(135deg, #0f0c29, #302b63)', songIds: ['1', '4', '6', '8', '14', '16'], type: 'auto', mood: 'focus' },
  { id: 'p2', name: 'Solar Vibes', description: 'Uplifting tracks to brighten your day', coverGradient: 'linear-gradient(135deg, #f2994a, #f2c94c)', songIds: ['3', '7', '10', '12', '15', '18'], type: 'auto', mood: 'happy' },
  { id: 'p3', name: 'Dreamscape', description: 'Float away with ethereal soundscapes', coverGradient: 'linear-gradient(135deg, #667eea, #764ba2)', songIds: ['2', '5', '9', '13', '17'], type: 'auto', mood: 'calm' },
  { id: 'p4', name: 'Electric Rush', description: 'High energy electronic for maximum momentum', coverGradient: 'linear-gradient(135deg, #f093fb, #f5576c)', songIds: ['1', '3', '6', '10', '14', '18'], type: 'auto', mood: 'energetic' },
  { id: 'p5', name: 'Memory Lane', description: 'Nostalgic melodies that take you back', coverGradient: 'linear-gradient(135deg, #ee9ca7, #ffdde1)', songIds: ['2', '5', '8', '11', '13', '16'], type: 'auto', mood: 'nostalgic' },
  { id: 'p6', name: 'My Favorites', description: 'Your most loved tracks', coverGradient: 'linear-gradient(135deg, #43e97b, #38f9d7)', songIds: ['1', '3', '5', '7', '9', '11', '13', '15', '17', '18'], type: 'manual' },
];

export const moods: Mood[] = [
  { id: 'happy', name: 'Happy', emoji: '😊', description: 'Uplifting & joyful vibes', gradient: 'linear-gradient(135deg, #f2994a, #f2c94c)', songIds: ['3', '7', '9', '10', '12', '15', '17', '18'] },
  { id: 'focus', name: 'Focus', emoji: '🎯', description: 'Deep concentration mode', gradient: 'linear-gradient(135deg, #0f0c29, #302b63)', songIds: ['1', '4', '6', '8', '14', '15', '16'] },
  { id: 'calm', name: 'Calm', emoji: '🌊', description: 'Peaceful & relaxing sounds', gradient: 'linear-gradient(135deg, #667eea, #764ba2)', songIds: ['2', '4', '5', '7', '9', '12', '13', '17'] },
  { id: 'energetic', name: 'Energetic', emoji: '⚡', description: 'High energy & powerful beats', gradient: 'linear-gradient(135deg, #f5576c, #ff0844)', songIds: ['1', '3', '6', '10', '14', '18'] },
  { id: 'nostalgic', name: 'Nostalgic', emoji: '💭', description: 'Memories & warm feelings', gradient: 'linear-gradient(135deg, #a18cd1, #fbc2eb)', songIds: ['2', '5', '8', '11', '13', '16'] },
];

export const formatDuration = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export const formatPlays = (plays: number): string => {
  if (plays >= 1000000) return `${(plays / 1000000).toFixed(1)}M`;
  if (plays >= 1000) return `${(plays / 1000).toFixed(0)}K`;
  return plays.toString();
};
