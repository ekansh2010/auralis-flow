import type { Song } from '@/types/music';
import { sourceLabel } from '@/lib/player';
import { cn } from '@/lib/utils';

/** Small pill telling listeners whether they get a preview, a full CC track or nothing (demo). */
export const SourceBadge = ({ song, className }: { song: Song; className?: string }) => {
  const label = song.previewOnly || song.source === 'itunes' ? '30s preview' : song.source === 'jamendo' ? 'Full track' : !song.audioUrl ? 'No audio' : null;
  if (!label) return null;
  return (
    <span
      title={sourceLabel(song) ?? undefined}
      className={cn(
        'inline-flex items-center rounded-full border px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide whitespace-nowrap',
        song.source === 'jamendo' ? 'border-primary/40 text-primary' : 'border-border text-muted-foreground',
        className,
      )}
    >
      {label}
    </span>
  );
};

/** Licence / provider attribution required by Jamendo (CC licence) and Apple (link back to Apple Music). */
export const Attribution = ({ song, className }: { song: Song; className?: string }) => {
  if (song.source === 'jamendo') {
    return (
      <span className={cn('text-[10px] text-muted-foreground', className)}>
        {song.licenseUrl ? (
          <a href={song.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
            {song.licenseName ?? 'Creative Commons'}
          </a>
        ) : (
          song.licenseName ?? 'Creative Commons'
        )}
        {' · '}
        {song.externalUrl ? (
          <a href={song.externalUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
            via Jamendo
          </a>
        ) : (
          'via Jamendo'
        )}
      </span>
    );
  }
  if (song.source === 'itunes') {
    return (
      <span className={cn('text-[10px] text-muted-foreground', className)}>
        Provided courtesy of iTunes
        {song.externalUrl && (
          <>
            {' · '}
            <a href={song.externalUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
              Listen on Apple Music
            </a>
          </>
        )}
      </span>
    );
  }
  return null;
};
