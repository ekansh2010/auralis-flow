import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronDown, Heart, ListMusic, Pause, Play, Radio, SkipBack, SkipForward } from 'lucide-react';
import { usePanel } from '@/contexts/PanelContext';
import { usePlayer } from '@/contexts/PlayerContext';
import { useMoods } from '@/hooks/useMusic';
import { useRadio } from '@/hooks/useMoodMap';
import { formatDuration } from '@/lib/format';
import { toAnchors } from '@/lib/moodMap';
import Artwork from '@/components/Artwork';
import Visualizer from '@/components/Visualizer';
import SleepTimerMenu from '@/components/SleepTimerMenu';
import { Attribution, SourceBadge } from '@/components/SourceBadge';

const R = 150;
const LENGTH = 2 * Math.PI * R;

/** Full-screen player. The ring around the artwork is the seek bar: drag around it to scrub. */
const NowPlaying = () => {
  const { panel, setPanel } = usePanel();
  const {
    currentSong, isPlaying, progress, currentTime, duration, queue, togglePlay, nextSong, prevSong, seek, toggleLike, isLiked,
  } = usePlayer();
  const moods = useMoods();
  const startRadio = useRadio();
  const navigate = useNavigate();
  const ring = useRef<SVGSVGElement>(null);
  const scrubbing = useRef(false);

  if (!currentSong) return null;

  const scrub = (e: React.PointerEvent) => {
    const r = ring.current!.getBoundingClientRect();
    // Clockwise from the top.
    const angle = Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2)));
    seek((((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)) * 100);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    seek(progress + (e.key === 'ArrowRight' ? 5 : -5));
  };

  const next = queue[queue.findIndex(s => s.id === currentSong.id) + 1];
  const songMoods = toAnchors(moods.data ?? []).filter(a => currentSong.moods.includes(a.id));
  const knob = (progress / 100) * Math.PI * 2 - Math.PI / 2;

  return (
    <DialogPrimitive.Root open={panel === 'now-playing'} onOpenChange={open => !open && setPanel(null)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          className="now-playing fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-background outline-none"
          aria-describedby={undefined}
        >
          <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
            <Artwork key={currentSong.id} song={currentSong} className="now-playing-backdrop absolute -inset-24" />
            <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/70 to-background" />
          </div>

          <div className="relative flex items-center justify-between p-5">
            <DialogPrimitive.Close aria-label="Close full-screen player" className="rounded-full p-2 text-muted-foreground hover:text-foreground">
              <ChevronDown className="h-6 w-6" />
            </DialogPrimitive.Close>
            <div className="flex items-center gap-3">
              <SleepTimerMenu />
              <button onClick={() => setPanel('queue')} aria-label="Open queue" className="p-1 text-muted-foreground hover:text-foreground">
                <ListMusic className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="relative flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-8">
            <div className="relative aspect-square w-[min(74vw,42vh)] min-w-[200px]">
              <Artwork song={currentSong} className={`disc absolute inset-[9%] rounded-full shadow-2xl ${isPlaying ? '' : 'paused'}`} />
              <svg
                ref={ring}
                viewBox="0 0 340 340"
                className="absolute inset-0 h-full w-full cursor-pointer touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary"
                role="slider"
                tabIndex={0}
                aria-label="Seek"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
                aria-valuetext={`${formatDuration(currentTime)} of ${formatDuration(duration)}`}
                onKeyDown={onKey}
                onPointerDown={e => {
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  scrubbing.current = true;
                  scrub(e);
                }}
                onPointerMove={e => scrubbing.current && scrub(e)}
                onPointerUp={() => (scrubbing.current = false)}
                onPointerCancel={() => (scrubbing.current = false)}
              >
                <circle cx="170" cy="170" r={R} fill="none" stroke="hsl(var(--foreground) / 0.14)" strokeWidth="5" />
                <circle
                  cx="170" cy="170" r={R} fill="none" stroke="hsl(var(--primary))" strokeWidth="5" strokeLinecap="round"
                  strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - progress / 100)} transform="rotate(-90 170 170)"
                />
                <circle cx={170 + Math.cos(knob) * R} cy={170 + Math.sin(knob) * R} r="9" fill="hsl(var(--foreground))" />
              </svg>
            </div>

            <div className="max-w-xl text-center">
              <DialogPrimitive.Title className="font-heading text-2xl font-bold text-foreground sm:text-4xl">{currentSong.title}</DialogPrimitive.Title>
              <p className="mt-1 text-muted-foreground">{currentSong.artist}</p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                <SourceBadge song={currentSong} />
                {songMoods.map(m => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setPanel(null);
                      navigate('/map');
                    }}
                    className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-xs text-foreground hover:bg-foreground/20"
                  >
                    {m.emoji} {m.name}
                  </button>
                ))}
              </div>
              <Attribution song={currentSong} className="mt-2 block" />
            </div>

            <div className="h-14 w-full max-w-md">
              <Visualizer isPlaying={isPlaying} barCount={40} />
            </div>

            <div className="flex items-center gap-6">
              <button onClick={() => toggleLike(currentSong.id)} aria-label={isLiked(currentSong.id) ? 'Unlike' : 'Like'} className="p-2">
                <Heart className={`h-5 w-5 ${isLiked(currentSong.id) ? 'fill-primary text-primary' : 'text-muted-foreground hover:text-foreground'}`} />
              </button>
              <button onClick={prevSong} aria-label="Previous" className="p-2 text-foreground"><SkipBack className="h-6 w-6" /></button>
              <button
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-foreground text-background transition-transform hover:scale-105"
              >
                {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="ml-1 h-6 w-6" />}
              </button>
              <button onClick={nextSong} aria-label="Next" className="p-2 text-foreground"><SkipForward className="h-6 w-6" /></button>
              <button onClick={() => startRadio(currentSong)} aria-label="Start radio from this song" title="Start radio" className="p-2 text-muted-foreground hover:text-foreground">
                <Radio className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs tabular-nums text-muted-foreground">
              {formatDuration(currentTime)} / {formatDuration(duration)}
              {next && <span> · Next: {next.title}</span>}
            </p>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default NowPlaying;
