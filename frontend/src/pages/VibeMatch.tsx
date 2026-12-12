import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useMutation } from '@tanstack/react-query';
import { Camera, ImagePlus, ListPlus, Loader2, Play, Shuffle, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { usePlayer } from '@/contexts/PlayerContext';
import { useAuth } from '@/contexts/AuthContext';
import { usePlaylistMutations } from '@/hooks/useMusic';
import SongCard from '@/components/SongCard';
import type { VibeMatch as VibeResult } from '@/types/music';

const MAX_SIDE = 1280;
const PROMPTS = ['Rainy evening, exams tomorrow', 'Golden hour road trip with friends', 'Gym at 6am, no excuses', 'Missing home'];
const MOOD_LABEL: Record<string, string> = {
  happy: 'Happy', focus: 'Focus', calm: 'Calm', energetic: 'Energetic', nostalgic: 'Nostalgic', melancholic: 'Melancholic', party: 'Party',
};

/** Downscale to a JPEG so photos upload fast; the model doesn't need full resolution to read a mood. */
async function toJpegBase64(file: File): Promise<{ data: string; preview: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const preview = canvas.toDataURL('image/jpeg', 0.85);
  return { data: preview.split(',')[1], preview };
}

const VibeMatch = () => {
  const { playQueue } = usePlayer();
  const { user } = useAuth();
  const { create } = usePlaylistMutations();
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<{ data: string; preview: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const match = useMutation<VibeResult, Error>({
    mutationFn: () => api.ai.vibe({ text: text.trim() || undefined, ...(photo ? { image: photo.data, mimeType: 'image/jpeg' } : {}) }),
    onError: (err) => toast.error(err.message),
  });

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Choose an image file.');
    try {
      setPhoto(await toJpegBase64(file));
    } catch {
      toast.error("Couldn't open that image. Try a JPG or PNG.");
    }
  };

  const canSubmit = (text.trim().length > 0 || photo) && !match.isPending;
  const result = match.data;
  const [c1, c2, c3] = result?.vibe.palette ?? [];

  const save = () => {
    if (!result) return;
    create.mutate(
      { name: result.vibe.title, description: result.vibe.description, songIds: result.songs.map((s) => s.id) },
      { onSuccess: (p) => toast.success(`Saved "${p.name}" to your library`), onError: (err) => toast.error(err.message) },
    );
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1100px]">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <Sparkles className="h-6 w-6 text-primary" />
          <h1 className="font-heading text-3xl font-bold text-foreground">Vibe Match</h1>
        </div>
        <p className="text-muted-foreground mb-8 max-w-2xl">
          Show Aurolis a photo, describe the moment, or both. AI reads the light, colours and setting, then builds a mix from the catalogue that sounds the way it looks.
        </p>
      </motion.div>

      <form
        onSubmit={(e) => { e.preventDefault(); if (canSubmit) match.mutate(); }}
        className="grid gap-4 rounded-2xl border border-border bg-card/60 p-4 sm:p-5 md:grid-cols-[220px_1fr]"
      >
        {/* Photo */}
        <div
          className="relative aspect-square overflow-hidden rounded-xl border border-dashed border-border bg-surface/60"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); pickPhoto(e.dataTransfer.files[0]); }}
        >
          <input ref={fileInput} type="file" accept="image/*" className="sr-only" id="vibe-photo" onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
          {photo ? (
            <>
              <img src={photo.preview} alt="Your photo" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setPhoto(null)} aria-label="Remove photo" className="absolute right-2 top-2 rounded-full bg-background/80 p-1.5 text-foreground hover:bg-background">
                <X className="h-4 w-4" />
              </button>
            </>
          ) : (
            <label htmlFor="vibe-photo" className="flex h-full cursor-pointer flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground hover:text-foreground">
              <ImagePlus className="h-8 w-8" />
              <span className="font-medium text-foreground">Add a photo</span>
              <span className="text-xs">Drop it here, choose a file, or take one</span>
              <span className="mt-1 inline-flex items-center gap-1 text-xs text-primary"><Camera className="h-3.5 w-3.5" /> Camera works on phones</span>
            </label>
          )}
        </div>

        {/* Words */}
        <div className="flex flex-col gap-3">
          <label htmlFor="vibe-text" className="text-sm font-medium text-foreground">Describe the moment <span className="text-muted-foreground font-normal">(optional with a photo)</span></label>
          <textarea
            id="vibe-text"
            value={text}
            maxLength={300}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="e.g. late night walk after a long day, a bit tired but happy"
            className="w-full resize-none rounded-xl border border-border bg-surface/60 p-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
          <div className="flex flex-wrap gap-2">
            {PROMPTS.map((p) => (
              <button key={p} type="button" onClick={() => setText(p)} className="rounded-full bg-surface px-3 py-1 text-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground">
                {p}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={!canSubmit}
            className="mt-auto inline-flex items-center justify-center gap-2 self-start rounded-full gradient-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {match.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {match.isPending ? 'Reading the vibe…' : result ? 'Match again' : 'Match my vibe'}
          </button>
        </div>
      </form>

      {result && (
        <motion.section key={result.vibe.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-10">
          {/* Vibe card, painted with the colours the AI pulled from the photo */}
          <div className="relative overflow-hidden rounded-2xl p-6 sm:p-8" style={{ background: `linear-gradient(135deg, ${c1}, ${c2} 55%, ${c3})` }}>
            <div className="absolute inset-0 bg-black/35" aria-hidden="true" />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl text-white">
                <p className="text-xs font-semibold uppercase tracking-widest text-white/70">Your vibe</p>
                <h2 className="mt-1 font-heading text-3xl font-bold sm:text-4xl">{result.vibe.title}</h2>
                <p className="mt-2 text-white/85">{result.vibe.description}</p>
                {result.vibe.seen && <p className="mt-2 text-xs text-white/65">Noticed: {result.vibe.seen}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  {result.vibe.moods.map((m) => (
                    <span key={m.id} className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
                      {MOOD_LABEL[m.id] ?? m.id} {Math.round(m.weight * 100)}%
                    </span>
                  ))}
                  <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">Energy {Math.round(result.vibe.energy * 10)}/10</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => playQueue(result.songs)} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black hover:bg-white/90">
                  <Play className="h-4 w-4" /> Play all
                </button>
                <button
                  onClick={() => playQueue([...result.songs].sort(() => Math.random() - 0.5))}
                  className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2.5 text-sm font-medium text-white backdrop-blur hover:bg-white/25"
                  aria-label="Shuffle play"
                >
                  <Shuffle className="h-4 w-4" />
                </button>
                {user && (
                  <button onClick={save} disabled={create.isPending} className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2.5 text-sm font-medium text-white backdrop-blur hover:bg-white/25 disabled:opacity-50">
                    <ListPlus className="h-4 w-4" /> Save
                  </button>
                )}
              </div>
            </div>
          </div>

          <p className="mt-6 mb-3 text-sm text-muted-foreground">{result.songs.length} tracks picked for this vibe</p>
          <div className="space-y-1">
            {result.songs.map((song, i) => (
              <SongCard key={song.id} song={song} index={i} variant="list" showReason reason={song.reasons.join(' · ')} />
            ))}
          </div>
        </motion.section>
      )}
    </div>
  );
};

export default VibeMatch;
