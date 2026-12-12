import { Play, Heart, Plus, ListStart, Radio } from 'lucide-react';
import type { Song } from '@/types/music';
import { formatDuration, formatPlays } from '@/lib/format';
import AddToPlaylistMenu from '@/components/AddToPlaylistMenu';
import { usePlayer } from '@/contexts/PlayerContext';
import { useRadio } from '@/hooks/useMoodMap';
import { toast } from 'sonner';
import { useGesture } from '@/hooks/useGesture';
import { motion } from 'framer-motion';
import { useState } from 'react';
import Artwork from '@/components/Artwork';
import { SourceBadge } from '@/components/SourceBadge';

interface SongCardProps {
  song: Song;
  index?: number;
  variant?: 'grid' | 'list' | 'compact';
  showReason?: boolean;
  reason?: string;
}

const SongCard = ({ song, index = 0, variant = 'grid', showReason, reason }: SongCardProps) => {
  const { playSong, toggleLike, isLiked, addToQueue, playNext, removeFromQueue, nextSong, currentSong } = usePlayer();
  const startRadio = useRadio();
  const [gestureIndicator, setGestureIndicator] = useState<string | null>(null);

  const gestureHandlers = useGesture({
    onSwipeRight: () => {
      toggleLike(song.id);
      setGestureIndicator('❤️ Liked');
      setTimeout(() => setGestureIndicator(null), 800);
    },
    onSwipeLeft: () => {
      // Skip it: move on if it is playing, otherwise take it out of the queue.
      if (currentSong?.id === song.id) nextSong();
      else removeFromQueue(song.id);
      setGestureIndicator('⏭ Skipped');
      setTimeout(() => setGestureIndicator(null), 800);
    },
    onSwipeUp: () => {
      addToQueue(song);
      setGestureIndicator('➕ Added to queue');
      setTimeout(() => setGestureIndicator(null), 800);
    },
    threshold: 40,
  });

  if (variant === 'list') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05 }}
        className="flex items-center gap-4 px-4 py-2.5 rounded-lg hover:bg-surface-hover transition-colors group cursor-pointer"
        onClick={() => playSong(song)}
        {...gestureHandlers}
      >
        <span className="w-6 text-sm text-muted-foreground text-right">{index + 1}</span>
        <Artwork song={song} thumb className="h-10 w-10 rounded flex-shrink-0">
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-background/40 rounded">
            <Play className="h-4 w-4 text-foreground" />
          </div>
        </Artwork>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{song.title}</p>
            <SourceBadge song={song} />
          </div>
          <p className="text-xs text-muted-foreground truncate">
            {song.artist}
            {showReason && reason && <span className="text-primary/80"> · {reason}</span>}
          </p>
        </div>
        <span className="hidden sm:block text-xs text-muted-foreground">{song.album}</span>
        <span className="text-xs text-muted-foreground">{formatPlays(song.plays)}</span>
        <button
          onClick={(e) => { e.stopPropagation(); playNext(song); toast.success(`"${song.title}" plays next`); }}
          aria-label={`Play ${song.title} next`}
          title="Play next"
          className="hidden p-1 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus:opacity-100 group-hover:opacity-100 sm:block"
        >
          <ListStart className="h-4 w-4" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); void startRadio(song); }}
          aria-label={`Start radio from ${song.title}`}
          title="Start radio"
          className="hidden p-1 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus:opacity-100 group-hover:opacity-100 sm:block"
        >
          <Radio className="h-4 w-4" />
        </button>
        <AddToPlaylistMenu song={song} />
        <button
          onClick={(e) => { e.stopPropagation(); toggleLike(song.id); }}
          aria-label={isLiked(song.id) ? `Unlike ${song.title}` : `Like ${song.title}`}
          className={`p-1 transition-opacity ${isLiked(song.id) ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}`}
        >
          <Heart className={`h-4 w-4 ${isLiked(song.id) ? 'fill-primary text-primary' : 'text-muted-foreground'}`} />
        </button>
        <span className="text-xs text-muted-foreground w-10 text-right">{formatDuration(song.duration)}</span>
      </motion.div>
    );
  }

  if (variant === 'compact') {
    return (
      <motion.div
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: index * 0.05 }}
        className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-surface-hover transition-colors cursor-pointer group"
        onClick={() => playSong(song)}
      >
        <Artwork song={song} thumb className="h-9 w-9 rounded flex-shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground truncate">{song.title}</p>
          <p className="text-[11px] text-muted-foreground truncate">{song.artist}</p>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); addToQueue(song); }}
          className="p-1 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground transition-all"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </motion.div>
    );
  }

  // Grid variant
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4 }}
      className="group relative rounded-xl bg-card p-3 hover-lift cursor-pointer overflow-hidden"
      onClick={() => playSong(song)}
      {...gestureHandlers}
    >
      {/* Gesture indicator overlay */}
      {gestureIndicator && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-10 flex items-center justify-center bg-background/80 rounded-xl"
        >
          <span className="text-lg font-heading font-semibold">{gestureIndicator}</span>
        </motion.div>
      )}

      {/* Cover art */}
      <Artwork song={song} className="aspect-square w-full rounded-lg mb-3">
        <SourceBadge song={song} className="absolute top-2 left-2 bg-background/70 backdrop-blur-sm" />
        {/* Play button overlay */}
        <div className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all shadow-lg">
          <Play className="h-4 w-4 ml-0.5" />
        </div>
      </Artwork>

      {/* Info */}
      <p className="text-sm font-medium text-foreground truncate">{song.title}</p>
      <p className="text-xs text-muted-foreground truncate mt-0.5">{song.artist}</p>
      {showReason && reason && (
        <p className="text-[10px] text-primary/70 mt-1.5 truncate">✨ {reason}</p>
      )}
    </motion.div>
  );
};

export default SongCard;
