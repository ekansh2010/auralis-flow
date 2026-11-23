import { useState } from 'react';
import type { Song } from '@/types/music';
import { cn } from '@/lib/utils';

interface ArtworkProps {
  song: Pick<Song, 'title' | 'coverGradient' | 'artworkUrl' | 'artworkThumbUrl'>;
  /** Use the small thumbnail (lists, mini player). */
  thumb?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/** Album art when the provider supplies it, the song's gradient otherwise (or if the image fails). */
const Artwork = ({ song, thumb, className, children }: ArtworkProps) => {
  const [failed, setFailed] = useState(false);
  const src = thumb ? song.artworkThumbUrl ?? song.artworkUrl : song.artworkUrl ?? song.artworkThumbUrl;
  return (
    <div className={cn('relative overflow-hidden', className)} style={{ background: song.coverGradient }}>
      {src && !failed && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {children}
    </div>
  );
};

export default Artwork;
