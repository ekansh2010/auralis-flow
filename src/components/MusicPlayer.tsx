import { usePlayer } from '@/contexts/PlayerContext';
import { formatDuration } from '@/data/mockData';
import {
  Play, Pause, SkipBack, SkipForward,
  Shuffle, Repeat, Repeat1, Volume2, VolumeX,
  Heart, Maximize2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const MusicPlayer = () => {
  const {
    currentSong, isPlaying, progress, volume,
    isShuffle, repeatMode, togglePlay, nextSong,
    prevSong, seek, setVolume, toggleShuffle,
    cycleRepeat, toggleFloating, toggleLike, isLiked,
  } = usePlayer();

  if (!currentSong) return null;

  const currentTime = Math.floor((progress / 100) * currentSong.duration);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        exit={{ y: 100 }}
        className="fixed bottom-0 left-0 right-0 z-50 glass-card border-t border-border"
        style={{ height: 'var(--player-height)' }}
      >
        {/* Progress bar */}
        <div
          className="absolute top-0 left-0 right-0 h-1 cursor-pointer group"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = ((e.clientX - rect.left) / rect.width) * 100;
            seek(pct);
          }}
        >
          <div className="absolute inset-0 bg-muted" />
          <motion.div
            className="absolute top-0 left-0 h-full gradient-primary"
            style={{ width: `${progress}%` }}
          />
          <div className="absolute top-0 left-0 right-0 h-full opacity-0 group-hover:opacity-100 transition-opacity bg-primary/10" />
        </div>

        <div className="flex items-center h-full px-4 lg:px-6 gap-4">
          {/* Song info */}
          <div className="flex items-center gap-3 min-w-0 flex-1 lg:flex-[0_0_280px]">
            <div
              className="h-12 w-12 rounded-lg flex-shrink-0 shadow-lg"
              style={{ background: currentSong.coverGradient }}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{currentSong.title}</p>
              <p className="text-xs text-muted-foreground truncate">{currentSong.artist}</p>
            </div>
            <button
              onClick={() => toggleLike(currentSong.id)}
              className="hidden sm:block flex-shrink-0 p-1 transition-colors"
            >
              <Heart
                className={`h-4 w-4 ${isLiked(currentSong.id) ? 'fill-primary text-primary' : 'text-muted-foreground hover:text-foreground'}`}
              />
            </button>
          </div>

          {/* Controls */}
          <div className="flex flex-col items-center gap-1 flex-1">
            <div className="flex items-center gap-3 lg:gap-5">
              <button
                onClick={toggleShuffle}
                className={`hidden sm:block p-1 transition-colors ${isShuffle ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
              >
                <Shuffle className="h-4 w-4" />
              </button>
              <button onClick={prevSong} className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                <SkipBack className="h-5 w-5" />
              </button>
              <button
                onClick={togglePlay}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-background hover:scale-105 transition-transform"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
              </button>
              <button onClick={nextSong} className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                <SkipForward className="h-5 w-5" />
              </button>
              <button
                onClick={cycleRepeat}
                className={`hidden sm:block p-1 transition-colors ${repeatMode !== 'off' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {repeatMode === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
              </button>
            </div>
            <div className="hidden lg:flex items-center gap-2 text-xs text-muted-foreground">
              <span className="w-10 text-right">{formatDuration(currentTime)}</span>
              <div className="w-[360px] h-1 bg-muted rounded-full overflow-hidden">
                <div className="h-full gradient-primary rounded-full" style={{ width: `${progress}%` }} />
              </div>
              <span className="w-10">{formatDuration(currentSong.duration)}</span>
            </div>
          </div>

          {/* Volume & extras */}
          <div className="hidden lg:flex items-center gap-3 flex-[0_0_200px] justify-end">
            <button onClick={toggleFloating} className="p-1 text-muted-foreground hover:text-foreground transition-colors">
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setVolume(volume > 0 ? 0 : 75)}
              className="p-1 text-muted-foreground hover:text-foreground transition-colors"
            >
              {volume > 0 ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <div
              className="w-24 h-1 bg-muted rounded-full cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = ((e.clientX - rect.left) / rect.width) * 100;
                setVolume(pct);
              }}
            >
              <div className="h-full bg-foreground rounded-full" style={{ width: `${volume}%` }} />
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default MusicPlayer;
