import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Disc3, Heart, Home, Keyboard, Library, ListMusic, Map as MapIcon, Maximize2, Palette, Play, Radio, SkipForward, Sparkles, User } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { usePanel } from '@/contexts/PanelContext';
import { usePlayer } from '@/contexts/PlayerContext';
import { themes, useTheme } from '@/contexts/ThemeContext';
import { useRadio } from '@/hooks/useMoodMap';
import { api } from '@/lib/api';
import Artwork from '@/components/Artwork';

const PAGES = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/map', label: 'Mood Map', icon: MapIcon },
  { to: '/vibe', label: 'Vibe Match: photo to playlist', icon: Sparkles },
  { to: '/mood', label: 'Moods', icon: Disc3 },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/themes', label: 'Themes', icon: Palette },
  { to: '/profile', label: 'Profile', icon: User },
];

const SHORTCUTS: [string, string][] = [
  ['Space', 'Play or pause'],
  ['← / →', 'Back or forward 5 seconds'],
  ['Shift + ← / →', 'Previous or next song'],
  ['↑ / ↓', 'Volume'],
  ['L', 'Like this song'],
  ['S', 'Shuffle'],
  ['R', 'Repeat'],
  ['M', 'Mute'],
  ['Q', 'Queue'],
  ['F', 'Full-screen player'],
  ['Ctrl + K or /', 'Search and commands'],
  ['?', 'This list'],
];

/** True when a key press belongs to whatever has focus rather than to the player. */
const isBusy = (el: Element | null, key: string) => {
  if (!(el instanceof HTMLElement || el instanceof SVGElement)) return false;
  if (el.closest('input, textarea, select, [contenteditable="true"], [role="menu"], [role="listbox"], [role="application"], [role="slider"]')) return true;
  // Space and Enter press the focused button or link.
  return (key === ' ' || key === 'Enter') && Boolean(el.closest('button, a, [role="button"]'));
};

/** Search + actions (Ctrl/⌘ K), the shortcut list, and the global keyboard handler. */
const CommandMenu = () => {
  const { panel, setPanel, togglePanel } = usePanel();
  const player = usePlayer();
  const { setTheme } = useTheme();
  const startRadio = useRadio();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const lastVolume = useRef(75);

  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 220);
    return () => clearTimeout(id);
  }, [text]);

  const results = useQuery({
    queryKey: ['search', query],
    queryFn: () => api.songs.list({ q: query, limit: 6, sort: 'popular' }),
    enabled: panel === 'search' && query.length >= 2,
    staleTime: 60_000,
  });

  // The handler reads the latest state through a ref, so it is attached only once.
  const handler = useRef<(e: KeyboardEvent) => void>(() => undefined);
  handler.current = e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      togglePanel('search');
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || isBusy(document.activeElement, e.key)) return;
    if (panel === 'search' || panel === 'shortcuts') return;
    const { currentSong, currentTime, duration, volume } = player;
    const jump = (s: number) => duration > 0 && player.seek(((currentTime + s) / duration) * 100);
    const actions: Record<string, () => void> = {
      '/': () => setPanel('search'),
      '?': () => setPanel('shortcuts'),
    };
    if (currentSong) {
      Object.assign(actions, {
        ' ': player.togglePlay,
        ArrowLeft: () => (e.shiftKey ? player.prevSong() : jump(-5)),
        ArrowRight: () => (e.shiftKey ? player.nextSong() : jump(5)),
        ArrowUp: () => player.setVolume(volume + 5),
        ArrowDown: () => player.setVolume(volume - 5),
        l: () => player.toggleLike(currentSong.id),
        s: player.toggleShuffle,
        r: player.cycleRepeat,
        q: () => togglePanel('queue'),
        f: () => togglePanel('now-playing'),
        m: () => {
          if (volume > 0) lastVolume.current = volume;
          player.setVolume(volume > 0 ? 0 : lastVolume.current);
        },
      });
    }
    const action = actions[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!action) return;
    e.preventDefault();
    action();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => handler.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const close = () => {
    setPanel(null);
    setText('');
  };
  const run = (fn: () => void) => () => {
    close();
    fn();
  };
  const t = text.trim().toLowerCase();
  const match = (label: string) => !t || label.toLowerCase().includes(t);

  const song = player.currentSong;
  const actions = [
    ...(song
      ? [
          { label: player.isPlaying ? 'Pause' : 'Play', icon: Play, fn: player.togglePlay },
          { label: 'Next song', icon: SkipForward, fn: player.nextSong },
          { label: player.isLiked(song.id) ? 'Unlike this song' : 'Like this song', icon: Heart, fn: () => player.toggleLike(song.id) },
          { label: 'Start radio from this song', icon: Radio, fn: () => void startRadio(song) },
          { label: 'Open queue', icon: ListMusic, fn: () => setPanel('queue') },
          { label: 'Full-screen player', icon: Maximize2, fn: () => setPanel('now-playing') },
        ]
      : []),
    { label: 'Keyboard shortcuts', icon: Keyboard, fn: () => setPanel('shortcuts') },
  ].filter(a => match(a.label));
  const pages = PAGES.filter(p => match(p.label));
  const themeMatches = themes.filter(x => match(`Theme ${x.name}`));
  const songs = query.length >= 2 ? results.data?.items ?? [] : [];

  return (
    <>
      <Dialog open={panel === 'search'} onOpenChange={open => !open && close()}>
        <DialogContent className="z-[90] overflow-hidden p-0" aria-describedby={undefined}>
          <DialogTitle className="sr-only">Search and commands</DialogTitle>
          <Command shouldFilter={false}>
            <CommandInput value={text} onValueChange={setText} placeholder="Search songs, artists, pages, actions…" />
            <CommandList className="max-h-[60vh]">
              <CommandEmpty>{results.isFetching || text.trim() !== query ? 'Searching…' : 'Nothing found.'}</CommandEmpty>
              {songs.length > 0 && (
                <CommandGroup heading="Songs">
                  {songs.map((s, i) => (
                    <CommandItem key={s.id} value={`song-${s.id}`} onSelect={run(() => player.playQueue(songs, i))} className="gap-3">
                      <Artwork song={s} thumb className="h-9 w-9 flex-shrink-0 rounded" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm">{s.title}</span>
                        <span className="block truncate text-xs opacity-70">{s.artist}</span>
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {actions.length > 0 && (
                <CommandGroup heading="Actions">
                  {actions.map(a => (
                    <CommandItem key={a.label} value={a.label} onSelect={run(a.fn)}>
                      <a.icon className="mr-3 h-4 w-4" /> {a.label}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {pages.length > 0 && (
                <CommandGroup heading="Go to">
                  {pages.map(p => (
                    <CommandItem key={p.to} value={p.to} onSelect={run(() => navigate(p.to))}>
                      <p.icon className="mr-3 h-4 w-4" /> {p.label}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {themeMatches.length > 0 && (
                <CommandGroup heading="Theme">
                  {themeMatches.map(x => (
                    <CommandItem key={x.id} value={`theme-${x.id}`} onSelect={run(() => setTheme(x.id))}>
                      <span className="mr-3 h-4 w-4 rounded-full" style={{ background: x.preview }} /> {x.name}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>

      <Dialog open={panel === 'shortcuts'} onOpenChange={open => !open && setPanel(null)}>
        <DialogContent className="z-[90]">
          <DialogTitle className="font-heading">Keyboard shortcuts</DialogTitle>
          <DialogDescription>They work anywhere in the app while you are not typing.</DialogDescription>
          <dl className="grid gap-2 text-sm">
            {SHORTCUTS.map(([keys, what]) => (
              <div key={keys} className="flex items-center justify-between gap-4">
                <dt className="text-muted-foreground">{what}</dt>
                <dd><kbd className="rounded border border-border bg-surface px-2 py-0.5 text-xs text-foreground">{keys}</kbd></dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CommandMenu;
