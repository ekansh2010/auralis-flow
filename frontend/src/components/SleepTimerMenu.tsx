import { useEffect, useState } from 'react';
import { Moon } from 'lucide-react';
import { toast } from 'sonner';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePlayer } from '@/contexts/PlayerContext';
import { formatDuration } from '@/lib/format';

const MINUTES = [5, 15, 30, 45, 60];

/** Stops the music after a while, fading out over the last seconds. */
const SleepTimerMenu = ({ className = '' }: { className?: string }) => {
  const { sleepTimer, setSleepTimer } = usePlayer();
  const [, tick] = useState(0);

  useEffect(() => {
    if (sleepTimer?.mode !== 'time') return;
    const id = setInterval(() => tick(n => n + 1), 1000);
    return () => clearInterval(id);
  }, [sleepTimer]);

  const left = sleepTimer?.mode === 'time' ? formatDuration(Math.max(0, Math.round((sleepTimer.endsAt - Date.now()) / 1000))) : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={sleepTimer ? `Sleep timer on${left ? `, ${left} left` : ', after this song'}` : 'Sleep timer'}
          title="Sleep timer"
          className={`flex items-center gap-1 p-1 transition-colors ${sleepTimer ? 'text-primary' : 'text-muted-foreground hover:text-foreground'} ${className}`}
        >
          <Moon className="h-4 w-4" />
          {left && <span className="text-[10px] tabular-nums">{left}</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-[80]">
        <DropdownMenuLabel>Stop the music</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {MINUTES.map(m => (
          <DropdownMenuItem
            key={m}
            onSelect={() => {
              setSleepTimer(m);
              toast.success(`Fading out in ${m} minutes`);
            }}
          >
            In {m} minutes
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem
          onSelect={() => {
            setSleepTimer('track');
            toast.success('Stopping after this song');
          }}
        >
          After this song
        </DropdownMenuItem>
        {sleepTimer && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setSleepTimer(null)}>Turn off timer</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default SleepTimerMenu;
