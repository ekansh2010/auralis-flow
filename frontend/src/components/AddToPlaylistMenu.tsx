import { ListPlus } from 'lucide-react';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/contexts/AuthContext';
import { usePlaylistMutations, usePlaylists } from '@/hooks/useMusic';
import type { Song } from '@/types/music';

/** "Add to playlist" menu for signed-in users (lists only playlists they can edit). */
const AddToPlaylistMenu = ({ song }: { song: Song }) => {
  const { user } = useAuth();
  const { data: playlists = [] } = usePlaylists();
  const { addSong } = usePlaylistMutations();

  if (!user) return null;
  const editable = playlists.filter(p => p.ownerId === user.id || (p.editorial && user.role === 'admin'));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          onClick={e => e.stopPropagation()}
          aria-label={`Add ${song.title} to a playlist`}
          className="p-1 opacity-0 group-hover:opacity-100 focus:opacity-100 text-muted-foreground hover:text-foreground transition-opacity"
        >
          <ListPlus className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent onClick={e => e.stopPropagation()} align="end">
        <DropdownMenuLabel>Add to playlist</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {editable.length === 0 && <DropdownMenuItem disabled>Create a playlist in your Library first</DropdownMenuItem>}
        {editable.map(p => (
          <DropdownMenuItem
            key={p.id}
            onSelect={() =>
              addSong.mutate(
                { playlistId: p.id, songId: song.id },
                {
                  onSuccess: () => toast.success(`Added "${song.title}" to ${p.name}`),
                  onError: err => toast.error(err.message),
                },
              )
            }
          >
            {p.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default AddToPlaylistMenu;
