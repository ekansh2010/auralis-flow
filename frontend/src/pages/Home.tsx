import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { usePlayer } from '@/contexts/PlayerContext';
import { useAuth } from '@/contexts/AuthContext';
import { useArtists, useHistory, usePlaylists, useRecommendations, useSongs } from '@/hooks/useMusic';
import { api } from '@/lib/api';
import { formatPlays } from '@/lib/format';
import SongCard from '@/components/SongCard';
import Visualizer from '@/components/Visualizer';
import Artwork from '@/components/Artwork';
import { Attribution, SourceBadge } from '@/components/SourceBadge';
import { ErrorState, GridSkeleton } from '@/components/QueryStatus';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { ArrowRight, Play, TrendingUp, Clock, Sparkles } from 'lucide-react';
import type { Playlist } from '@/types/music';

const Home = () => {
  const { playQueue, isPlaying, currentSong } = usePlayer();
  const { user } = useAuth();
  const [greeting] = useState(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  });

  const recommendations = useRecommendations();
  const history = useHistory();
  const popular = useSongs({ sort: 'popular', limit: 50 });
  const playlists = usePlaylists();
  const artists = useArtists();

  // Signed-in listeners see what they actually played; everyone else gets the current hits.
  const quickPlay = (history.data?.length ? history.data : popular.data?.items ?? []).slice(0, 6);
  const quickPlayLoading = popular.isLoading || (Boolean(user) && history.isLoading);
  const topMixes = (playlists.data ?? []).filter(p => p.editorial).slice(0, 4);

  const playPlaylist = async (playlist: Playlist) => {
    try {
      const detail = await api.playlists.get(playlist.id);
      if (detail.songs.length === 0) {
        toast.info('This playlist is empty.');
        return;
      }
      playQueue(detail.songs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load playlist');
    }
  };

  const playArtist = async (artistId: string) => {
    try {
      const { items } = await api.songs.list({ artistId });
      playQueue(items);
    } catch {
      toast.error('Could not load songs for this artist');
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1400px]">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="font-heading text-3xl lg:text-4xl font-bold text-foreground">
          {greeting}{user ? `, ${user.username}` : ''}
        </h1>
        <p className="text-muted-foreground mt-1">Ready to discover something new?</p>
      </motion.div>

      {/* Mood Map */}
      <Link
        to="/map"
        className="group mb-8 flex items-center gap-5 overflow-hidden rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
      >
        <svg viewBox="0 0 120 64" className="h-16 w-28 flex-shrink-0" aria-hidden="true">
          <path d="M8 54 C 34 54, 40 22, 62 30 S 92 10, 112 10" fill="none" stroke="hsl(var(--primary))" strokeWidth="3" strokeLinecap="round" />
          {[[8, 54], [40, 37], [73, 29], [112, 10]].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={i === 3 ? 6 : 4} fill={i === 3 ? 'hsl(var(--primary))' : 'hsl(var(--background))'} stroke="hsl(var(--primary))" strokeWidth="2" />
          ))}
        </svg>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-lg font-bold text-foreground">Draw how you want to feel</p>
          <p className="text-sm text-muted-foreground">Trace a line across the Mood Map and get a setlist that follows it.</p>
        </div>
        <ArrowRight className="h-5 w-5 flex-shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
      </Link>

      {/* Quick play grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-10">
        {quickPlayLoading && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
        {!quickPlayLoading &&
          quickPlay.map((song, i) => (
            <motion.button
              key={song.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => playQueue(quickPlay, i)}
              className="flex items-center gap-3 rounded-lg bg-surface hover:bg-surface-hover transition-colors overflow-hidden group"
            >
              <Artwork song={song} thumb className="h-14 w-14 flex-shrink-0" />
              <span className="text-sm font-medium text-foreground truncate pr-3">{song.title}</span>
              <div className="ml-auto pr-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Play className="h-3.5 w-3.5 ml-0.5" />
                </div>
              </div>
            </motion.button>
          ))}
      </div>
      {popular.isError && (
        <div className="mb-10">
          <ErrorState onRetry={() => popular.refetch()} />
        </div>
      )}

      {/* Now playing visualizer (if playing) */}
      {currentSong && isPlaying && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="mb-10 rounded-2xl glass-card p-6 overflow-hidden"
        >
          <div className="flex items-center gap-4 mb-4">
            <Artwork song={currentSong} className="h-16 w-16 rounded-xl flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-primary font-medium uppercase tracking-wider">Now Playing</p>
              <div className="flex items-center gap-2">
                <p className="font-heading text-lg font-bold text-foreground truncate">{currentSong.title}</p>
                <SourceBadge song={currentSong} />
              </div>
              <p className="text-sm text-muted-foreground">{currentSong.artist}</p>
              <Attribution song={currentSong} />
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
        {recommendations.isLoading && <GridSkeleton />}
        {recommendations.isError && <ErrorState onRetry={() => recommendations.refetch()} />}
        {recommendations.data && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {recommendations.data.map((song, i) => (
              <SongCard key={song.id} song={song} index={i} showReason reason={song.reason} />
            ))}
          </div>
        )}
      </section>

      {/* Your mixes */}
      <section className="mb-10">
        <div className="flex items-center gap-2 mb-5">
          <TrendingUp className="h-5 w-5 text-primary" />
          <h2 className="font-heading text-xl font-bold text-foreground">Your Mixes</h2>
        </div>
        {playlists.isLoading && <GridSkeleton count={4} />}
        {playlists.isError && <ErrorState onRetry={() => playlists.refetch()} />}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {topMixes.map((playlist, i) => (
            <motion.button
              key={playlist.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              onClick={() => playPlaylist(playlist)}
              className="rounded-xl bg-card p-3 text-left hover-lift group"
            >
              <div className="aspect-square w-full rounded-lg mb-3 relative overflow-hidden" style={{ background: playlist.coverGradient }}>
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
        {artists.isError && <ErrorState onRetry={() => artists.refetch()} />}
        <div className="flex gap-5 overflow-x-auto pb-2 scrollbar-hide">
          {artists.isLoading &&
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 w-28 rounded-full flex-shrink-0" />)}
          {(artists.data ?? []).map((artist, i) => (
            <motion.button
              key={artist.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.06 }}
              onClick={() => playArtist(artist.id)}
              className="flex flex-col items-center gap-2 flex-shrink-0 cursor-pointer group"
            >
              <div className="h-28 w-28 rounded-full overflow-hidden group-hover:scale-105 transition-transform" style={{ background: artist.avatarGradient }}>
                {artist.imageUrl && <img src={artist.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />}
              </div>
              <p className="text-sm font-medium text-foreground max-w-[7rem] truncate">{artist.name}</p>
              <p className="text-[11px] text-muted-foreground">
                {artist.monthlyListeners > 0 ? `${formatPlays(artist.monthlyListeners)} listeners` : `${artist.songCount ?? 0} tracks`}
              </p>
            </motion.button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Home;
