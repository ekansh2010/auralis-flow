import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { songs, playlists, formatDuration } from '@/data/mockData';
import { usePlayer } from '@/contexts/PlayerContext';
import SongCard from '@/components/SongCard';
import { Heart, Music, ListMusic, Clock } from 'lucide-react';

type Tab = 'liked' | 'all' | 'playlists';

const Library = () => {
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const { isLiked, playQueue } = usePlayer();

  const likedSongs = useMemo(() => songs.filter(s => isLiked(s.id)), [isLiked]);
  const totalDuration = useMemo(() => {
    const secs = songs.reduce((acc, s) => acc + s.duration, 0);
    const hours = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    return `${hours}h ${mins}m`;
  }, []);

  const tabs: { id: Tab; label: string; icon: typeof Music }[] = [
    { id: 'all', label: 'All Songs', icon: Music },
    { id: 'liked', label: 'Liked', icon: Heart },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
  ];

  return (
    <div className="p-6 lg:p-8 max-w-[1400px]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-heading text-3xl font-bold text-foreground mb-1">Your Library</h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
          <Clock className="h-4 w-4" />
          <span>{songs.length} songs · {totalDuration}</span>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-6">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`relative flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-primary text-primary-foreground'
                : 'bg-surface text-muted-foreground hover:text-foreground hover:bg-surface-hover'
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
            {tab.id === 'liked' && likedSongs.length > 0 && (
              <span className="text-xs">{likedSongs.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'all' && (
        <div className="space-y-1">
          {songs.map((song, i) => (
            <SongCard key={song.id} song={song} index={i} variant="list" />
          ))}
        </div>
      )}

      {activeTab === 'liked' && (
        <>
          {likedSongs.length === 0 ? (
            <div className="text-center py-20">
              <Heart className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No liked songs yet</p>
              <p className="text-sm text-muted-foreground/60 mt-1">Swipe right on a song to like it!</p>
            </div>
          ) : (
            <div className="space-y-1">
              {likedSongs.map((song, i) => (
                <SongCard key={song.id} song={song} index={i} variant="list" />
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'playlists' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {playlists.map((playlist, i) => (
            <motion.button
              key={playlist.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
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
                  <ListMusic className="h-8 w-8 text-foreground/70" />
                </div>
              </div>
              <p className="text-sm font-medium text-foreground truncate">{playlist.name}</p>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {playlist.songIds.length} tracks · {playlist.type === 'auto' ? 'Auto' : 'Manual'}
              </p>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
};

export default Library;
