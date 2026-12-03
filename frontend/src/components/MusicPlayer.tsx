import { usePlayer } from '@/contexts/PlayerContext';
import { formatDuration } from '@/lib/format';
import {
  Play, Pause, SkipBack, SkipForward,
  Shuffle, Repeat, Repeat1, Volume2, VolumeX,
  Heart, Maximize2, ListMusic, PictureInPicture2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Artwork from '@/components/Artwork';
import SleepTimerMenu from '@/components/SleepTimerMenu';
import { usePanel } from '@/contexts/PanelContext';
import { Attribution, SourceBadge } from '@/components/SourceBadge';

const MusicPlayer = () => {
  const {
    currentSong, isPlaying, progress, volume,
    isShuffle, repeatMode, togglePlay, nextSong,
    prevSong, seek, setVolume, toggleShuffle,
    cycleRepeat, toggleFloating, toggleLike, isLiked,
    currentTime, duration, isBuffering,
  } = usePlayer();
  const { setPanel, togglePanel } = usePanel();

  if (!currentSong) return null;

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
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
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
            <button onClick={() => setPanel('now-playing')} aria-label="Open full-screen player" className="group relative flex-shrink-0">
              <Artwork song={currentSong} thumb className="h-12 w-12 rounded-lg shadow-lg" />
              <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-background/60 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <Maximize2 className="h-4 w-4 text-foreground" />
              </span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{currentSong.title}</p>
                <SourceBadge song={currentSong} />
              </div>
              <p className="text-xs text-muted-foreground truncate">{currentSong.artist}</p>
              <Attribution song={currentSong} className="hidden md:block truncate" />
            </div>
            <button
              onClick={() => toggleLike(currentSong.id)}
              aria-label={isLiked(currentSong.id) ? 'Unlike' : 'Like'}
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
                aria-label="Shuffle"
                aria-pressed={isShuffle}
                className={`hidden sm:block p-1 transition-colors ${isShuffle ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
              >
                <Shuffle className="h-4 w-4" />
              </button>
              <button onClick={prevSong} aria-label="Previous" className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                <SkipBack className="h-5 w-5" />
              </button>
              <button
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className={`flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-background hover:scale-105 transition-transform ${isPlaying && isBuffering ? 'animate-pulse' : ''}`}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
              </button>
              <button onClick={nextSong} aria-label="Next" className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                <SkipForward className="h-5 w-5" />
              </button>
              <button
                onClick={cycleRepeat}
                aria-label={`Repeat: ${repeatMode}`}
                className={`hidden sm:block p-1 transition-colors ${repeatMode !== 'off' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {repeatMode === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
              </button>
            </div>
            <div className="hidden lg:flex items-center gap-2 text-xs text-muted-foreground">
              <span className="w-10 text-right">{formatDuration(currentTime)}</span>
              <div
                className="w-[360px] h-1 bg-muted rounded-full overflow-hidden cursor-pointer"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  seek(((e.clientX - rect.left) / rect.width) * 100);
                }}
              >
                <div className="h-full gradient-primary rounded-full" style={{ width: `${progress}%` }} />
              </div>
              <span className="w-10">{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Queue on phones and tablets */}
          <button onClick={() => togglePanel('queue')} aria-label="Queue" className="p-1 text-muted-foreground hover:text-foreground transition-colors lg:hidden">
            <ListMusic className="h-5 w-5" />
          </button>

          {/* Volume & extras */}
          <div className="hidden lg:flex items-center gap-3 flex-[0_0_260px] justify-end">
            <SleepTimerMenu />
            <button onClick={() => togglePanel('queue')} aria-label="Queue" title="Queue (Q)" className="p-1 text-muted-foreground hover:text-foreground transition-colors">
              <ListMusic className="h-4 w-4" />
            </button>
            <button onClick={toggleFloating} aria-label="Floating player" title="Floating player" className="p-1 text-muted-foreground hover:text-foreground transition-colors">
              <PictureInPicture2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setVolume(volume > 0 ? 0 : 75)}
              aria-label={volume > 0 ? 'Mute' : 'Unmute'}
              className="p-1 text-muted-foreground hover:text-foreground transition-colors"
            >
              {volume > 0 ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <div
              role="slider"
              aria-label="Volume"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(volume)}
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
