import { useState, useRef, useEffect, useCallback } from 'react';
import { usePlayer } from '@/contexts/PlayerContext';
import { Play, Pause, SkipForward, Heart, X, Minus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const FloatingMiniPlayer = () => {
  const {
    currentSong, isPlaying, progress, isFloatingOpen,
    togglePlay, nextSong, toggleFloating, toggleLike, isLiked, queue,
  } = usePlayer();

  const [position, setPosition] = useState({ x: 20, y: 100 });
  const [isDragging, setIsDragging] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; posX: number; posY: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      posX: position.x,
      posY: position.y,
    };
  }, [position]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging || !dragRef.current) return;
      const newX = dragRef.current.posX + (e.clientX - dragRef.current.startX);
      const newY = dragRef.current.posY + (e.clientY - dragRef.current.startY);
      setPosition({ x: newX, y: newY });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      dragRef.current = null;
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  if (!isFloatingOpen || !currentSong) return null;

  // Predict next song
  const currentIndex = queue.findIndex(s => s.id === currentSong.id);
  const nextPredicted = queue[currentIndex + 1] ?? null;

  return (
    <AnimatePresence>
      <motion.div
        ref={containerRef}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.8 }}
        className="fixed z-[60] select-none"
        style={{
          right: position.x,
          top: position.y,
          cursor: isDragging ? 'grabbing' : 'grab',
        }}
      >
        <div
          className={`glass-card rounded-2xl overflow-hidden glow-border transition-all ${
            isMinimized ? 'w-[200px]' : 'w-[300px]'
          }`}
        >
          {/* Header - draggable */}
          <div
            className="flex items-center justify-between px-3 py-2 bg-surface/50"
            onMouseDown={handleMouseDown}
          >
            <span className="text-xs font-heading font-semibold text-muted-foreground uppercase tracking-wider">
              Now Playing
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="p-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                onClick={toggleFloating}
                className="p-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Current song */}
              <div className="p-4">
                <div className="flex items-center gap-3">
                  <div
                    className="h-14 w-14 rounded-lg flex-shrink-0"
                    style={{ background: currentSong.coverGradient }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground truncate">{currentSong.title}</p>
                    <p className="text-xs text-muted-foreground truncate">{currentSong.artist}</p>
                    {/* Progress */}
                    <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                      <div className="h-full gradient-primary rounded-full transition-all" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center justify-center gap-4 mt-4">
                  <button
                    onClick={() => toggleLike(currentSong.id)}
                    className="p-1.5 transition-colors"
                  >
                    <Heart
                      className={`h-4 w-4 ${isLiked(currentSong.id) ? 'fill-primary text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                    />
                  </button>
                  <button
                    onClick={togglePlay}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground hover:scale-105 transition-transform"
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                  </button>
                  <button
                    onClick={nextSong}
                    className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Next predicted */}
              {nextPredicted && (
              <div className="border-t border-border px-4 py-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">Up Next</p>
                <div className="flex items-center gap-2">
                  <div
                    className="h-8 w-8 rounded flex-shrink-0"
                    style={{ background: nextPredicted.coverGradient }}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{nextPredicted.title}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{nextPredicted.artist}</p>
                  </div>
                </div>
              </div>
              )}
            </>
          )}

          {isMinimized && (
            <div className="flex items-center gap-2 px-3 py-2">
              <div
                className="h-8 w-8 rounded flex-shrink-0"
                style={{ background: currentSong.coverGradient }}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-foreground truncate">{currentSong.title}</p>
              </div>
              <button onClick={togglePlay} className="p-1 text-foreground">
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default FloatingMiniPlayer;
