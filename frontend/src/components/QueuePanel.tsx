import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, ListPlus, Radio, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { usePanel } from '@/contexts/PanelContext';
import { usePlayer } from '@/contexts/PlayerContext';
import { useAuth } from '@/contexts/AuthContext';
import { usePlaylistMutations } from '@/hooks/useMusic';
import { useRadio } from '@/hooks/useMoodMap';
import { formatTotalDuration } from '@/lib/format';
import Artwork from '@/components/Artwork';

const QueuePanel = () => {
  const { panel, setPanel } = usePanel();
  const { queue, currentSong, isShuffle, playSong, removeFromQueue, moveInQueue, clearQueue } = usePlayer();
  const { isAuthenticated } = useAuth();
  const { create } = usePlaylistMutations();
  const startRadio = useRadio();
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const at = queue.findIndex(s => s.id === currentSong?.id);
  const upcoming = queue.slice(at + 1);
  const total = upcoming.reduce((n, s) => n + (s.previewOnly ? 30 : s.duration), 0);

  const save = () =>
    create.mutate(
      { name: `Queue, ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`, songIds: queue.map(s => s.id) },
      { onSuccess: p => toast.success(`Saved "${p.name}" to your library`), onError: err => toast.error(err.message) },
    );

  return (
    <Sheet open={panel === 'queue'} onOpenChange={open => !open && setPanel(null)}>
      <SheetContent className="flex w-full flex-col gap-0 border-border bg-card p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border p-5 text-left">
          <SheetTitle className="font-heading">Queue</SheetTitle>
          <SheetDescription>
            {upcoming.length === 0
              ? 'Nothing up next.'
              : `${upcoming.length} up next · ${formatTotalDuration(total)}${isShuffle ? ' · shuffled' : ''}`}
          </SheetDescription>
          <div className="flex flex-wrap gap-2 pt-2">
            {currentSong && (
              <button onClick={() => startRadio(currentSong)} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
                <Radio className="h-3.5 w-3.5" /> Start radio
              </button>
            )}
            {isAuthenticated && queue.length > 0 && (
              <button onClick={save} disabled={create.isPending} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs text-foreground hover:bg-surface-hover disabled:opacity-50">
                <ListPlus className="h-3.5 w-3.5" /> Save as playlist
              </button>
            )}
            {upcoming.length > 0 && (
              <button onClick={clearQueue} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs text-foreground hover:bg-surface-hover">
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-3">
          {currentSong && (
            <div className="mb-3 flex items-center gap-3 rounded-lg bg-surface p-2">
              <Artwork song={currentSong} thumb className="h-11 w-11 flex-shrink-0 rounded" />
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase tracking-wider text-primary">Now playing</p>
                <p className="truncate text-sm font-medium text-foreground">{currentSong.title}</p>
                <p className="truncate text-xs text-muted-foreground">{currentSong.artist}</p>
              </div>
            </div>
          )}

          {upcoming.length === 0 && (
            <p className="px-2 py-10 text-center text-sm text-muted-foreground">
              Swipe up on a song to queue it, or start a radio from what is playing.
            </p>
          )}

          <ul>
            {upcoming.map((song, i) => (
              <li
                key={song.id}
                draggable
                onDragStart={e => {
                  e.dataTransfer.effectAllowed = 'move';
                  setDragged(song.id);
                }}
                onDragOver={e => {
                  e.preventDefault();
                  setOver(song.id);
                }}
                onDrop={e => {
                  e.preventDefault();
                  if (dragged) moveInQueue(dragged, song.id);
                }}
                onDragEnd={() => {
                  setDragged(null);
                  setOver(null);
                }}
                className={`group flex items-center gap-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-surface-hover ${
                  dragged === song.id ? 'opacity-40' : ''
                } ${over === song.id && dragged && dragged !== song.id ? 'ring-1 ring-primary' : ''}`}
              >
                <GripVertical className="hidden h-4 w-4 flex-shrink-0 cursor-grab text-muted-foreground sm:block" aria-hidden="true" />
                <button onClick={() => playSong(song)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Play ${song.title} now`}>
                  <Artwork song={song} thumb className="h-10 w-10 flex-shrink-0 rounded" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-foreground">{song.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{song.artist}</span>
                  </span>
                </button>
                <button
                  onClick={() => moveInQueue(song.id, upcoming[i - 1].id)}
                  disabled={i === 0}
                  aria-label={`Move ${song.title} up`}
                  className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-20"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => moveInQueue(song.id, upcoming[i + 1].id)}
                  disabled={i === upcoming.length - 1}
                  aria-label={`Move ${song.title} down`}
                  className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-20"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => removeFromQueue(song.id)} aria-label={`Remove ${song.title}`} className="p-1.5 text-muted-foreground hover:text-destructive">
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default QueuePanel;
