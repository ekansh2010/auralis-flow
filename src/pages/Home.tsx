import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { songs, artists, playlists, formatPlays } from '@/data/mockData';
import { usePlayer } from '@/contexts/PlayerContext';
import SongCard from '@/components/SongCard';
import Visualizer from '@/components/Visualizer';
import { Play, TrendingUp, Clock, Sparkles } from 'lucide-react';

const reasons = [
  'Matches your evening vibe',
  'Because you liked Neon Pulse',
  'Popular in your area',
  'Based on your listening history',
  'Trending this week',
  'Similar to your favorites',
  'Discovered for you',
  'Fresh release for you',
];

const Home = () => {
  const { playSong, playQueue, isPlaying, currentSong } = usePlayer();
  const [greeting] = useState(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  });

  const recommended = useMemo(() => 
    songs.slice(0, 8).map((s, i) => ({ ...s, reason: reasons[i] })),
    []
  );

  const recentlyPlayed = useMemo(() => songs.slice(5, 11), []);
  const topMixes = useMemo(() => playlists.slice(0, 4), []);

  return (
    <div className="p-6 lg:p-8 max-w-[1400px]">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="font-heading text-3xl lg:text-4xl font-bold text-foreground">
          {greeting}
        </h1>
        <p className="text-muted-foreground mt-1">Ready to discover something new?</p>
      </motion.div>

      {/* Quick play grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-10">
        {recentlyPlayed.map((song, i) => (
          <motion.button
            key={song.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            onClick={() => { playQueue(songs, songs.findIndex(s => s.id === song.id)); }}
            className="flex items-center gap-3 rounded-lg bg-surface hover:bg-surface-hover transition-colors overflow-hidden group"
          >
            <div
              className="h-14 w-14 flex-shrink-0"
              style={{ background: song.coverGradient }}
            />
            <span className="text-sm font-medium text-foreground truncate pr-3">{song.title}</span>
            <div className="ml-auto pr-3 opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Play className="h-3.5 w-3.5 ml-0.5" />
              </div>
            </div>
          </motion.button>
        ))}
      </div>

      {/* Now playing visualizer (if playing) */}
      {currentSong && isPlaying && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="mb-10 rounded-2xl glass-card p-6 overflow-hidden"
        >
          <div className="flex items-center gap-4 mb-4">
            <div
              className="h-16 w-16 rounded-xl flex-shrink-0"
              style={{ background: currentSong.coverGradient }}
            />
            <div>
              <p className="text-xs text-primary font-medium uppercase tracking-wider">Now Playing</p>
              <p className="font-heading text-lg font-bold text-foreground">{currentSong.title}</p>
              <p className="text-sm text-muted-foreground">{currentSong.artist}</p>
            </div>
          </div>
          <div className="h-16">
            <Visualizer isPlaying={true} barCount={48} />
          </div>
        </motion.div>
      )}

      {/* Recommended for you */}
      <section className="mb-10">
        <div className="flex items-center gap-2 mb-5">
          <Sparkles className="h-5 w-5 text-primary" />
          <h2 className="font-heading text-xl font-bold text-foreground">Made for You</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {recommended.map((song, i) => (
            <SongCard
              key={song.id}
              song={song}
              index={i}
              showReason
              reason={song.reason}
            />
          ))}
        </div>
      </section>

      {/* Your mixes */}
      <section className="mb-10">
        <div className="flex items-center gap-2 mb-5">
          <TrendingUp className="h-5 w-5 text-primary" />
          <h2 className="font-heading text-xl font-bold text-foreground">Your Mixes</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {topMixes.map((playlist, i) => (
            <motion.button
              key={playlist.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              onClick={() => {
                const playlistSongs = playlist.songIds.map(id => songs.find(s => s.id === id)!).filter(Boolean);
                playQueue(playlistSongs);
              }}
              className="rounded-xl bg-card p-3 text-left hover-lift group"
            >
              <div
                className="aspect-square w-full rounded-lg mb-3 relative overflow-hidden"
                style={{ background: playlist.coverGradient }}
              >
                <div className="absolute inset-0 flex items-center justify-center bg-background/20">
                  <span className="font-heading text-2xl font-bold text-foreground/90">
                    {playlist.name.split(' ').map(w => w[0]).join('')}
                  </span>
                </div>
                <div className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all">
                  <Play className="h-4 w-4 ml-0.5" />
                </div>
              </div>
              <p className="text-sm font-medium text-foreground truncate">{playlist.name}</p>
              <p className="text-xs text-muted-foreground truncate mt-0.5">{playlist.description}</p>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Top Artists */}
      <section className="mb-10">
        <div className="flex items-center gap-2 mb-5">
          <Clock className="h-5 w-5 text-primary" />
          <h2 className="font-heading text-xl font-bold text-foreground">Top Artists</h2>
        </div>
        <div className="flex gap-5 overflow-x-auto pb-2 scrollbar-hide">
          {artists.map((artist, i) => (
            <motion.div
              key={artist.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.06 }}
              className="flex flex-col items-center gap-2 flex-shrink-0 cursor-pointer group"
            >
              <div
                className="h-28 w-28 rounded-full group-hover:scale-105 transition-transform"
                style={{ background: artist.avatarGradient }}
              />
              <p className="text-sm font-medium text-foreground">{artist.name}</p>
              <p className="text-[11px] text-muted-foreground">{formatPlays(artist.monthlyListeners)} listeners</p>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Home;
