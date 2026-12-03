import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { ListPlus, Map as MapIcon, Play, RefreshCw } from 'lucide-react';
import { usePlayer } from '@/contexts/PlayerContext';
import { useAuth } from '@/contexts/AuthContext';
import { usePlaylistMutations } from '@/hooks/useMusic';
import { useIsMobile } from '@/hooks/use-mobile';
import { useMoodMap } from '@/hooks/useMoodMap';
import { buildSetlist, clampPoint, describePoint, JOURNEYS, moodColor, type Anchor, type Point, type Stop } from '@/lib/moodMap';
import { ErrorState } from '@/components/QueryStatus';
import { Skeleton } from '@/components/ui/skeleton';
import Artwork from '@/components/Artwork';

const PAD = 90;
const LENGTHS = [8, 12, 20];
/** Shorter strokes than this count as a tap. */
const TAP = 0.12;

const pathLength = (p: Point[]) => p.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - p[i].x, q.y - p[i].y), 0);

interface Trip {
  path: Point[];
  stops: Stop[];
  label: string;
}
// Kept while the app is open, so leaving the page doesn't throw a setlist away.
let lastTrip: Trip | null = null;

const nameTrip = (path: Point[], anchors: Anchor[]): string => {
  const start = describePoint(path[0], anchors, 2);
  const end = describePoint(path[path.length - 1], anchors, 1);
  if (path.length === 1) return `${start.map(s => s.anchor.name).join(' + ')} mix`;
  if (start[0].anchor.id === end[0].anchor.id) return `Around ${end[0].anchor.name}`;
  return `${start[0].anchor.name} to ${end[0].anchor.name}`;
};

const MoodMap = () => {
  const { anchors, songs, isLoading, isError, retry } = useMoodMap();
  const { playQueue, currentSong, isPlaying, isShuffle, toggleShuffle } = usePlayer();
  const { isAuthenticated } = useAuth();
  const { create } = usePlaylistMutations();
  const svg = useRef<SVGSVGElement>(null);
  // Phones get a taller map, so the moods stay readable and easy to hit.
  const [W, H] = useIsMobile() ? [600, 660] : [1000, 640];
  const toX = (x: number) => PAD + ((x + 1) / 2) * (W - PAD * 2);
  const toY = (y: number) => PAD + ((1 - y) / 2) * (H - PAD * 2);
  const drawing = useRef(false);
  const [draft, setDraft] = useState<Point[]>([]);
  const [cursor, setCursor] = useState<Point>({ x: 0, y: 0 });
  const [length, setLength] = useState(12);
  const [trip, setTripState] = useState<Trip | null>(lastTrip);

  const setTrip = (t: Trip | null) => {
    lastTrip = t;
    setTripState(t);
  };

  const build = (path: Point[], count = length, label?: string) => {
    const stops = buildSetlist(path, songs, anchors, count);
    if (stops.length === 0) {
      toast.info('No playable songs are tagged with moods yet.');
      return;
    }
    setTrip({ path, stops, label: label ?? nameTrip(path, anchors) });
  };

  const play = (index = 0) => {
    if (!trip) return;
    if (isShuffle) toggleShuffle(); // a journey only makes sense in order
    playQueue(trip.stops.map(s => s.song), index);
  };

  const locate = (e: React.PointerEvent): Point => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    return clampPoint({ x: ((px - PAD) / (W - PAD * 2)) * 2 - 1, y: 1 - ((py - PAD) / (H - PAD * 2)) * 2 });
  };

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drawing.current = true;
    const p = locate(e);
    setCursor(p);
    setDraft([p]);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const p = locate(e);
    setCursor(p);
    setDraft(d => {
      const last = d[d.length - 1];
      return last && Math.hypot(p.x - last.x, p.y - last.y) < 0.03 ? d : [...d, p];
    });
  };
  const onUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (draft.length) build(pathLength(draft) < TAP ? [draft[0]] : draft);
    setDraft([]);
  };
  const onCancel = () => {
    drawing.current = false;
    setDraft([]);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = 0.08;
    const move: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: step }, ArrowDown: { x: 0, y: -step },
    };
    if (move[e.key]) {
      e.preventDefault();
      setCursor(c => clampPoint({ x: c.x + move[e.key].x, y: c.y + move[e.key].y }));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation(); // Space here builds a mix rather than pausing
      build([cursor]);
    }
  };

  const here = useMemo(() => describePoint(cursor, anchors), [cursor, anchors]);
  const shown = useMemo(() => (draft.length ? draft : trip?.path ?? []), [draft, trip]);
  const line = shown.map((p, i) => `${i ? 'L' : 'M'}${toX(p.x).toFixed(1)} ${toY(p.y).toFixed(1)}`).join(' ');
  const playingIndex = trip ? trip.stops.findIndex(s => s.song.id === currentSong?.id) : -1;
  const ends = useMemo(() => {
    if (!shown.length || !anchors.length) return ['hsl(var(--primary))', 'hsl(var(--primary))'];
    return [shown[0], shown[shown.length - 1]].map(p => moodColor(describePoint(p, anchors, 1)[0].anchor.gradient));
  }, [shown, anchors]);

  // Land the cursor somewhere meaningful for keyboard users.
  useEffect(() => {
    if (trip) setCursor(trip.path[trip.path.length - 1]);
  }, [trip]);

  const save = () => {
    if (!trip) return;
    create.mutate(
      { name: trip.label.slice(0, 80), description: 'Made on the Mood Map', songIds: trip.stops.map(s => s.song.id) },
      { onSuccess: p => toast.success(`Saved "${p.name}" to your library`), onError: err => toast.error(err.message) },
    );
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1400px]">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <MapIcon className="h-6 w-6 text-primary" />
          <h1 className="font-heading text-3xl font-bold text-foreground">Mood Map</h1>
        </div>
        <p className="text-muted-foreground mb-6 max-w-2xl">
          Tap where you are for a mix. Or draw a line from how you feel to how you want to feel, and the songs will take you there.
        </p>
      </motion.div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {JOURNEYS.map(j => (
          <button
            key={j.id}
            disabled={isLoading || songs.length === 0}
            onClick={() => build(j.path, length, j.name)}
            className="rounded-full border border-border bg-surface px-4 py-2 text-left text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-surface-hover disabled:opacity-50"
          >
            {j.name} <span className="ml-1 text-xs font-normal text-muted-foreground">{j.hint}</span>
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1 rounded-full bg-surface p-1" role="group" aria-label="Setlist length">
          {LENGTHS.map(n => (
            <button
              key={n}
              aria-pressed={length === n}
              onClick={() => {
                setLength(n);
                if (trip) build(trip.path, n, trip.label);
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${length === n ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {n} songs
            </button>
          ))}
        </div>
      </div>

      {isError && <ErrorState onRetry={retry} />}
      {isLoading && <Skeleton className="w-full rounded-2xl" style={{ aspectRatio: `${W} / ${H}` }} />}

      {!isLoading && !isError && (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="mood-map glass-card relative overflow-hidden rounded-2xl">
            <svg
              ref={svg}
              viewBox={`0 0 ${W} ${H}`}
              className="block w-full cursor-crosshair touch-none select-none outline-none"
              tabIndex={0}
              role="application"
              aria-label="Mood map. Arrow keys move the marker, Enter makes a mix there."
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onCancel}
              onKeyDown={onKey}
            >
              <defs>
                {anchors.map(a => (
                  <radialGradient key={a.id} id={`mm-${a.id}`}>
                    <stop offset="0%" stopColor={moodColor(a.gradient)} stopOpacity="0.5" />
                    <stop offset="100%" stopColor={moodColor(a.gradient)} stopOpacity="0" />
                  </radialGradient>
                ))}
                <linearGradient
                  id="mm-line"
                  gradientUnits="userSpaceOnUse"
                  x1={shown.length ? toX(shown[0].x) : 0}
                  y1={shown.length ? toY(shown[0].y) : 0}
                  x2={shown.length ? toX(shown[shown.length - 1].x) : W}
                  y2={shown.length ? toY(shown[shown.length - 1].y) + 0.1 : H}
                >
                  <stop offset="0%" stopColor={ends[0]} />
                  <stop offset="100%" stopColor={ends[1]} />
                </linearGradient>
              </defs>

              {anchors.map(a => (
                <circle key={a.id} cx={toX(a.x)} cy={toY(a.y)} r={210} fill={`url(#mm-${a.id})`} />
              ))}

              <g className="mm-axis">
                <line x1={PAD / 2} x2={W - PAD / 2} y1={H / 2} y2={H / 2} />
                <line y1={PAD / 2} y2={H - PAD / 2} x1={W / 2} x2={W / 2} />
                <text x={24} y={H / 2 - 12}>calm</text>
                <text x={W - 24} y={H / 2 - 12} textAnchor="end">energetic</text>
                <text x={W / 2 + 12} y={34}>bright</text>
                <text x={W / 2 + 12} y={H - 20}>heavy</text>
              </g>

              {shown.length > 1 && <path d={line} className="mm-path" stroke="url(#mm-line)" />}

              {!draft.length &&
                trip &&
                trip.path.length > 1 &&
                trip.stops.map((s, i) => (
                  <circle
                    key={s.song.id}
                    cx={toX(s.point.x)}
                    cy={toY(s.point.y)}
                    r={i === playingIndex ? 13 : 7}
                    className={`mm-stop ${i === playingIndex ? 'on' : ''}`}
                    pointerEvents="none"
                  />
                ))}

              {anchors.map(a => (
                <g key={a.id} pointerEvents="none">
                  <text x={toX(a.x)} y={toY(a.y)} textAnchor="middle" fontSize="34">{a.emoji}</text>
                  <text x={toX(a.x)} y={toY(a.y) + 30} textAnchor="middle" className="mm-label">{a.name}</text>
                </g>
              ))}

              <g transform={`translate(${toX(cursor.x)} ${toY(cursor.y)})`} pointerEvents="none" className="mm-cursor">
                <circle r="20" />
                <circle r="4" />
              </g>
            </svg>
            {here.length > 0 && (
              <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2" aria-live="polite">
                {here.map(({ anchor, weight }) => (
                  <span key={anchor.id} className="rounded-full bg-background/70 px-2.5 py-1 text-xs text-foreground backdrop-blur">
                    {Math.round(weight * 100)}% {anchor.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <section aria-label="Setlist" className="min-w-0">
            {!trip ? (
              <div className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                Your setlist appears here. Try dragging from <b className="text-foreground">Melancholic</b> up to{' '}
                <b className="text-foreground">Happy</b>.
              </div>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 basis-full">
                    <h2 className="font-heading text-xl font-bold text-foreground">{trip.label}</h2>
                    <p className="text-sm text-muted-foreground">{trip.stops.length} songs</p>
                  </div>
                  <div className="flex flex-shrink-0 gap-2">
                    <button
                      onClick={() => build(trip.path, length, trip.label)}
                      aria-label="Pick different songs"
                      title="Pick different songs"
                      className="rounded-full bg-surface p-2.5 text-muted-foreground hover:text-foreground"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    {isAuthenticated && (
                      <button
                        onClick={save}
                        disabled={create.isPending}
                        aria-label="Save as playlist"
                        title="Save as playlist"
                        className="rounded-full bg-surface p-2.5 text-muted-foreground hover:text-foreground disabled:opacity-50"
                      >
                        <ListPlus className="h-4 w-4" />
                      </button>
                    )}
                    <button onClick={() => play()} className="flex items-center gap-2 rounded-full gradient-primary px-5 py-2 text-sm font-medium text-primary-foreground">
                      <Play className="h-4 w-4" /> Play
                    </button>
                  </div>
                </div>
                <ol className="max-h-[520px] space-y-1 overflow-y-auto pr-1">
                  {trip.stops.map((s, i) => {
                    const mood = describePoint(s.point, anchors, 1)[0]?.anchor;
                    return (
                      <li key={s.song.id}>
                        <button
                          onClick={() => play(i)}
                          className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface-hover ${i === playingIndex ? 'bg-surface' : ''}`}
                        >
                          <span className="h-9 w-1 flex-shrink-0 rounded-full" style={{ background: mood ? moodColor(mood.gradient) : undefined }} />
                          <Artwork song={s.song} thumb className="h-10 w-10 flex-shrink-0 rounded" />
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate text-sm font-medium ${i === playingIndex && isPlaying ? 'text-primary' : 'text-foreground'}`}>{s.song.title}</span>
                            <span className="block truncate text-xs text-muted-foreground">{s.song.artist}</span>
                          </span>
                          <span className="text-xs text-muted-foreground">{mood?.name}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default MoodMap;
