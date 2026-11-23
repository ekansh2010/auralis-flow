import { useState } from 'react';
import { motion } from 'framer-motion';
import { usePlayer } from '@/contexts/PlayerContext';
import { useMood, useMoods } from '@/hooks/useMusic';
import MoodCard from '@/components/MoodCard';
import SongCard from '@/components/SongCard';
import { ErrorState, ListSkeleton } from '@/components/QueryStatus';
import { Skeleton } from '@/components/ui/skeleton';
import { Disc3, Play } from 'lucide-react';

const MoodSelector = () => {
  const [activeMood, setActiveMood] = useState<string | null>(null);
  const { playQueue } = usePlayer();
  const moods = useMoods();
  const moodDetail = useMood(activeMood);

  const moodSongs = moodDetail.data?.songs ?? [];
  const activeMoodData = moodDetail.data;

  return (
    <div className="p-6 lg:p-8 max-w-[1400px]">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <Disc3 className="h-6 w-6 text-primary" />
          <h1 className="font-heading text-3xl font-bold text-foreground">How are you feeling?</h1>
        </div>
        <p className="text-muted-foreground mb-8">Select a mood and we'll create the perfect playlist for you.</p>
      </motion.div>

      {/* Mood cards */}
      {moods.isError && <ErrorState onRetry={() => moods.refetch()} />}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4 mb-10">
        {moods.isLoading && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        {(moods.data ?? []).map((mood, i) => (
          <MoodCard
            key={mood.id}
            mood={mood}
            isActive={activeMood === mood.id}
            onClick={() => setActiveMood(activeMood === mood.id ? null : mood.id)}
            index={i}
          />
        ))}
      </div>

      {activeMood && moodDetail.isLoading && <ListSkeleton />}
      {activeMood && moodDetail.isError && <ErrorState onRetry={() => moodDetail.refetch()} />}

      {/* Generated playlist */}
      {activeMoodData && moodSongs.length > 0 && (
        <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} key={activeMood}>
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-heading text-xl font-bold text-foreground">
                {activeMoodData.emoji} {activeMoodData.name} Mix
              </h2>
              <p className="text-sm text-muted-foreground">
                {moodSongs.length < activeMoodData.songCount ? `Top ${moodSongs.length} of ${activeMoodData.songCount}` : moodSongs.length} tracks curated for your mood
              </p>
            </div>
            <button
              onClick={() => playQueue(moodSongs)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full gradient-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-opacity"
            >
              <Play className="h-4 w-4" />
              Play All
            </button>
          </div>

          <div className="space-y-1">
            {moodSongs.map((song, i) => (
              <SongCard key={song.id} song={song} index={i} variant="list" />
            ))}
          </div>
        </motion.section>
      )}

      {activeMoodData && moodSongs.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">No tracks are tagged with this mood yet.</p>
      )}

      {/* Hint when no mood selected */}
      {!activeMood && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="text-center py-16">
          <div className="text-5xl mb-4 animate-float">🎵</div>
          <p className="text-muted-foreground">Tap a mood to generate your perfect playlist</p>
          <p className="text-sm text-muted-foreground/60 mt-1">Swipe right to like • Swipe left to skip • Swipe up to queue</p>
        </motion.div>
      )}
    </div>
  );
};

export default MoodSelector;
