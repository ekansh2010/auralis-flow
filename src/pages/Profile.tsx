import { motion } from 'framer-motion';
import { usePlayer } from '@/contexts/PlayerContext';
import { useTheme, themes } from '@/contexts/ThemeContext';
import { songs, formatPlays } from '@/data/mockData';
import { User, Music, Heart, Clock, BarChart3 } from 'lucide-react';
import { useMemo } from 'react';

const Profile = () => {
  const { likedSongs } = usePlayer();
  const { currentTheme, themeConfig } = useTheme();

  const stats = useMemo(() => {
    const totalPlays = songs.reduce((acc, s) => acc + s.plays, 0);
    const totalHours = Math.floor(songs.reduce((acc, s) => acc + s.duration, 0) / 3600);
    return {
      totalSongs: songs.length,
      likedCount: likedSongs.size,
      totalPlays: formatPlays(totalPlays),
      totalHours,
    };
  }, [likedSongs]);

  const topGenres = useMemo(() => {
    const genreCounts: Record<string, number> = {};
    songs.forEach(s => {
      genreCounts[s.genre] = (genreCounts[s.genre] || 0) + 1;
    });
    return Object.entries(genreCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, []);

  return (
    <div className="p-6 lg:p-8 max-w-[1400px]">
      {/* Profile header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-6 mb-10"
      >
        <div className="h-24 w-24 rounded-full gradient-primary flex items-center justify-center">
          <User className="h-10 w-10 text-primary-foreground" />
        </div>
        <div>
          <h1 className="font-heading text-3xl font-bold text-foreground">Listener</h1>
          <p className="text-muted-foreground">
            Theme: <span className="text-primary">{themeConfig.name}</span>
          </p>
        </div>
      </motion.div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        {[
          { icon: Music, label: 'Songs', value: stats.totalSongs, color: 'text-primary' },
          { icon: Heart, label: 'Liked', value: stats.likedCount, color: 'text-primary' },
          { icon: BarChart3, label: 'Total Plays', value: stats.totalPlays, color: 'text-primary' },
          { icon: Clock, label: 'Hours', value: `${stats.totalHours}h`, color: 'text-primary' },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="rounded-xl bg-card p-5"
          >
            <stat.icon className={`h-5 w-5 ${stat.color} mb-3`} />
            <p className="font-heading text-2xl font-bold text-foreground">{stat.value}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Top genres */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="mb-10"
      >
        <h2 className="font-heading text-xl font-bold text-foreground mb-4">Top Genres</h2>
        <div className="space-y-3">
          {topGenres.map(([genre, count], i) => {
            const maxCount = topGenres[0][1] as number;
            const pct = ((count as number) / maxCount) * 100;
            return (
              <div key={genre} className="flex items-center gap-4">
                <span className="text-sm font-medium text-foreground w-40 truncate">{genre}</span>
                <div className="flex-1 h-2 bg-surface rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ delay: 0.5 + i * 0.1, duration: 0.6 }}
                    className="h-full gradient-primary rounded-full"
                  />
                </div>
                <span className="text-xs text-muted-foreground w-8 text-right">{count}</span>
              </div>
            );
          })}
        </div>
      </motion.section>

      {/* Gesture guide */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="rounded-2xl glass-card p-6"
      >
        <h2 className="font-heading text-xl font-bold text-foreground mb-4">Gesture Controls</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { gesture: 'Swipe Right →', action: 'Like song', emoji: '❤️' },
            { gesture: 'Swipe Left ←', action: 'Skip song', emoji: '⏭' },
            { gesture: 'Swipe Up ↑', action: 'Add to queue', emoji: '➕' },
            { gesture: 'Swipe Down ↓', action: 'Minimize player', emoji: '⬇️' },
          ].map((item) => (
            <div key={item.gesture} className="flex items-center gap-3 p-3 rounded-lg bg-surface">
              <span className="text-xl">{item.emoji}</span>
              <div>
                <p className="text-sm font-medium text-foreground">{item.gesture}</p>
                <p className="text-xs text-muted-foreground">{item.action}</p>
              </div>
            </div>
          ))}
        </div>
      </motion.section>
    </div>
  );
};

export default Profile;
