import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import type { Playlist } from "@/types/music";

const CATALOG_STALE = 5 * 60_000;

export const queryKeys = {
  songs: (params: object = {}) => ["songs", params] as const,
  artists: ["artists"] as const,
  moods: ["moods"] as const,
  mood: (id: string) => ["moods", id] as const,
  stats: ["stats"] as const,
  playlists: (userId: string | undefined) => ["playlists", userId ?? "anon"] as const,
  playlist: (id: string) => ["playlist", id] as const,
  recommendations: (userId: string | undefined) => ["recommendations", userId ?? "anon"] as const,
  likes: ["me", "likes"] as const,
  history: ["me", "history"] as const,
  userStats: ["me", "stats"] as const,
};

export const useSongs = (params: Parameters<typeof api.songs.list>[0] = {}) =>
  useQuery({ queryKey: queryKeys.songs(params), queryFn: () => api.songs.list(params), staleTime: CATALOG_STALE });

export const useArtists = () => useQuery({ queryKey: queryKeys.artists, queryFn: () => api.artists.list(24), staleTime: CATALOG_STALE });

export const useMoods = () => useQuery({ queryKey: queryKeys.moods, queryFn: api.moods.list, staleTime: CATALOG_STALE });

export const useMood = (id: string | null) =>
  useQuery({ queryKey: queryKeys.mood(id ?? ""), queryFn: () => api.moods.get(id!), enabled: Boolean(id), staleTime: CATALOG_STALE });

export const useCatalogStats = () => useQuery({ queryKey: queryKeys.stats, queryFn: api.stats, staleTime: CATALOG_STALE });

export const usePlaylists = () => {
  const { user } = useAuth();
  return useQuery({ queryKey: queryKeys.playlists(user?.id), queryFn: () => api.playlists.list("all") });
};

export const useRecommendations = () => {
  const { user } = useAuth();
  return useQuery({ queryKey: queryKeys.recommendations(user?.id), queryFn: () => api.recommendations(8) });
};

export const useHistory = () => {
  const { isAuthenticated } = useAuth();
  return useQuery({ queryKey: queryKeys.history, queryFn: () => api.me.history(6), enabled: isAuthenticated });
};

export const useUserStats = () => {
  const { isAuthenticated } = useAuth();
  return useQuery({ queryKey: queryKeys.userStats, queryFn: api.me.stats, enabled: isAuthenticated });
};

/** Mutations for the signed-in user's playlists; all keep the playlist list cache fresh. */
export const usePlaylistMutations = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.playlists(user?.id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
  };

  const create = useMutation({
    mutationFn: (body: { name: string; description?: string; isPublic?: boolean; songIds?: string[] }) => api.playlists.create(body),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (id: string) => api.playlists.remove(id), onSuccess: refresh });
  const addSong = useMutation({
    mutationFn: ({ playlistId, songId }: { playlistId: string; songId: string }) => api.playlists.addSong(playlistId, songId),
    onSuccess: (playlist: Playlist) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.playlist(playlist.id) });
      refresh();
    },
  });

  return { create, remove, addSong };
};
