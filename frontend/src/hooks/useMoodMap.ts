import { useCallback, useMemo } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { buildSetlist, songPoint, toAnchors } from "@/lib/moodMap";
import { queryKeys, useMoods } from "@/hooks/useMusic";
import { usePlayer } from "@/contexts/PlayerContext";
import type { Song } from "@/types/music";

const STALE = 5 * 60_000;
const NO_MOODS: never[] = [];

/** Every mood's songs, plus the moods placed on the map. Shares its cache with the Mood page. */
export const useMoodMap = () => {
  const moods = useMoods();
  const list = moods.data ?? NO_MOODS;
  const details = useQueries({
    queries: list.map((m) => ({ queryKey: queryKeys.mood(m.id), queryFn: () => api.moods.get(m.id), staleTime: STALE })),
  });
  const anchors = useMemo(() => toAnchors(list), [list]);
  const songs = details.flatMap((d) => d.data?.songs ?? []);
  return {
    anchors,
    songs,
    isLoading: moods.isLoading || (songs.length === 0 && details.some((d) => d.isLoading)),
    isError: moods.isError || (details.length > 0 && details.every((d) => d.isError)),
    retry: () => {
      moods.refetch();
      details.forEach((d) => d.isError && d.refetch());
    },
  };
};

/** Song radio: lines up songs that sit in the same place on the map, without stopping the music. */
export const useRadio = () => {
  const queryClient = useQueryClient();
  const { currentSong, playSong, setUpcoming } = usePlayer();

  return useCallback(
    async (song: Song) => {
      try {
        if (currentSong?.id !== song.id) playSong(song);
        const moods = await queryClient.fetchQuery({ queryKey: queryKeys.moods, queryFn: api.moods.list, staleTime: STALE });
        const anchors = toAnchors(moods);
        const point = songPoint(song, anchors);
        if (!point) {
          toast.info("This song has no mood yet, so there is nothing to match it with.");
          return;
        }
        const details = await Promise.all(
          song.moods
            .filter((m) => anchors.some((a) => a.id === m))
            .map((id) => queryClient.fetchQuery({ queryKey: queryKeys.mood(id), queryFn: () => api.moods.get(id), staleTime: STALE })),
        );
        const pool = details.flatMap((d) => d.songs).filter((s) => s.id !== song.id);
        const stops = buildSetlist([point], pool, anchors, 20);
        if (stops.length === 0) {
          toast.info("No similar songs found yet.");
          return;
        }
        setUpcoming(stops.map((s) => s.song));
        toast.success(`Radio: ${stops.length} songs that feel like "${song.title}"`);
      } catch {
        toast.error("Could not start the radio. Please try again.");
      }
    },
    [queryClient, currentSong, playSong, setUpcoming],
  );
};
