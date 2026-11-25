import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { usePlayer } from '@/contexts/PlayerContext';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys, useCatalogStats, usePlaylistMutations, usePlaylists, useSongs } from '@/hooks/useMusic';
import { api } from '@/lib/api';
import { formatTotalDuration } from '@/lib/format';
import SongCard from '@/components/SongCard';
import { ErrorState, GridSkeleton, ListSkeleton } from '@/components/QueryStatus';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Label } from '@/components/ui/label';
import { Heart, Music, ListMusic, Clock, Plus, Search, Trash2 } from 'lucide-react';
import type { Playlist } from '@/types/music';

type Tab = 'liked' | 'all' | 'playlists';

const Library = () => {
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const { playQueue, likedSongs } = usePlayer();
  const { user, isAuthenticated, isLoading: sessionLoading } = useAuth();

  const query = search.trim();
  const songs = useSongs({ q: query || undefined, sort: 'popular', limit: 100 });
  const allSongs = useSongs({ sort: 'popular', limit: 100 });
  const stats = useCatalogStats();
  const playlists = usePlaylists();
  const { create, remove } = usePlaylistMutations();
  const serverLikes = useQuery({ queryKey: queryKeys.likes, queryFn: api.me.likes, enabled: isAuthenticated });

  // Signed-in: liked songs come from the server; guests: filter the catalogue by session likes.
  const likedList = isAuthenticated
    ? (serverLikes.data?.songs ?? []).filter(s => likedSongs.has(s.id))
    : (allSongs.data?.items ?? []).filter(s => likedSongs.has(s.id));

  // While a stored session is being verified, show placeholders rather than the guest UI.
  const likesLoading = sessionLoading || (isAuthenticated && serverLikes.isLoading);

  const tabs: { id: Tab; label: string; icon: typeof Music }[] = [
    { id: 'all', label: 'All Songs', icon: Music },
    { id: 'liked', label: 'Liked', icon: Heart },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
  ];

  const playPlaylist = async (playlist: Playlist) => {
    try {
      const detail = await api.playlists.get(playlist.id);
      if (detail.songs.length === 0) {
        toast.info('This playlist is empty — add songs from the song list.');
        return;
      }
      playQueue(detail.songs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load playlist');
    }
  };

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    create.mutate(
      { name: newName.trim(), description: newDescription.trim() },
      {
        onSuccess: p => {
          toast.success(`Created "${p.name}"`);
          setCreateOpen(false);
          setNewName('');
          setNewDescription('');
        },
        onError: err => toast.error(err.message),
      },
    );
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1400px]">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="font-heading text-3xl font-bold text-foreground mb-1">Your Library</h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
          <Clock className="h-4 w-4" />
          <span>
            {stats.data ? `${stats.data.songCount} songs · ${formatTotalDuration(stats.data.totalDurationSeconds)}` : 'Loading catalogue…'}
          </span>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {tabs.map(tab => (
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
            {tab.id === 'liked' && likedSongs.size > 0 && <span className="text-xs">{likedSongs.size}</span>}
          </button>
        ))}
        {activeTab === 'all' && (
          <div className="relative ml-auto w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search songs, artists, albums"
              aria-label="Search songs"
              className="pl-9 rounded-full bg-surface border-border"
            />
          </div>
        )}
      </div>

      {/* Content */}
      {activeTab === 'all' && (
        <>
          {songs.isLoading && <ListSkeleton />}
          {songs.isError && <ErrorState onRetry={() => songs.refetch()} />}
          {songs.data && songs.data.items.length === 0 && (
            <p className="py-16 text-center text-muted-foreground">No songs match “{query}”.</p>
          )}
          <div className="space-y-1">
            {(songs.data?.items ?? []).map((song, i) => (
              <SongCard key={song.id} song={song} index={i} variant="list" />
            ))}
          </div>
        </>
      )}

      {activeTab === 'liked' && (
        <>
          {likesLoading && <ListSkeleton />}
          {likesLoading ? null : likedList.length === 0 ? (
            <div className="text-center py-20">
              <Heart className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No liked songs yet</p>
              <p className="text-sm text-muted-foreground/60 mt-1">Swipe right on a song to like it!</p>
              {!isAuthenticated && (
                <p className="text-sm text-muted-foreground/60 mt-3">
                  <Link to="/login" className="text-primary hover:underline">Sign in</Link> to keep your likes across devices.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              {likedList.map((song, i) => (
                <SongCard key={song.id} song={song} index={i} variant="list" />
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'playlists' && (
        <>
          {playlists.isLoading && <GridSkeleton />}
          {playlists.isError && <ErrorState onRetry={() => playlists.refetch()} />}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {sessionLoading ? (
              <Skeleton className="rounded-xl min-h-[180px]" aria-label="Loading account" />
            ) : isAuthenticated ? (
              <button
                onClick={() => setCreateOpen(true)}
                className="rounded-xl border-2 border-dashed border-border p-3 text-left hover:border-primary/60 transition-colors flex flex-col items-center justify-center gap-2 min-h-[180px]"
              >
                <Plus className="h-8 w-8 text-primary" />
                <span className="text-sm font-medium text-foreground">New playlist</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="rounded-xl border-2 border-dashed border-border p-3 hover:border-primary/60 transition-colors flex flex-col items-center justify-center gap-2 text-center min-h-[180px]"
              >
                <Plus className="h-8 w-8 text-primary" />
                <span className="text-sm font-medium text-foreground">Sign in to create playlists</span>
              </Link>
            )}
            {(playlists.data ?? []).map((playlist, i) => {
              const ownedByMe = playlist.ownerId === user?.id;
              return (
                <motion.div
                  key={playlist.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="relative rounded-xl bg-card p-3 text-left hover-lift group"
                >
                  <button onClick={() => playPlaylist(playlist)} className="block w-full text-left">
                    <div className="aspect-square w-full rounded-lg mb-3 relative overflow-hidden" style={{ background: playlist.coverGradient }}>
                      <div className="absolute inset-0 flex items-center justify-center bg-background/20">
                        <ListMusic className="h-8 w-8 text-foreground/70" />
                      </div>
                    </div>
                    <p className="text-sm font-medium text-foreground truncate">{playlist.name}</p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {playlist.songCount} tracks · {playlist.editorial ? (playlist.type === 'manual' ? 'Editorial' : 'Auto') : 'Yours'}
                    </p>
                  </button>
                  {ownedByMe && (
                    <button
                      onClick={() =>
                        remove.mutate(playlist.id, {
                          onSuccess: () => toast.success(`Deleted "${playlist.name}"`),
                          onError: err => toast.error(err.message),
                        })
                      }
                      aria-label={`Delete ${playlist.name}`}
                      className="absolute top-5 right-5 rounded-full bg-background/70 p-2 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </motion.div>
              );
            })}
          </div>
        </>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <form onSubmit={submitCreate}>
            <DialogHeader>
              <DialogTitle>New playlist</DialogTitle>
              <DialogDescription>Give it a name — you can add songs from any song list afterwards.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="playlist-name">Name</Label>
                <Input id="playlist-name" value={newName} onChange={e => setNewName(e.target.value)} maxLength={80} required autoFocus />
              </div>
              <div className="space-y-2">
                <Label htmlFor="playlist-description">Description</Label>
                <Input id="playlist-description" value={newDescription} onChange={e => setNewDescription(e.target.value)} maxLength={300} />
              </div>
            </div>
            <DialogFooter>
              <button
                type="submit"
                disabled={create.isPending || !newName.trim()}
                className="px-5 py-2 rounded-full bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
              >
                {create.isPending ? 'Creating…' : 'Create'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Library;
