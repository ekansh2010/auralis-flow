import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { usePlayer } from '@/contexts/PlayerContext';
import { useCatalogStats, useUserStats } from '@/hooks/useMusic';
import { api } from '@/lib/api';
import { formatPlays } from '@/lib/format';
import AuraCard from '@/components/AuraCard';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { User, Music, Heart, Clock, BarChart3, ListMusic, LogOut, ShieldCheck, LogIn } from 'lucide-react';

const Profile = () => {
  const { user, isLoading: sessionLoading, logout, applySession } = useAuth();
  const { themeConfig } = useTheme();
  const { likedSongs } = usePlayer();
  const navigate = useNavigate();
  const catalog = useCatalogStats();
  const mine = useUserStats();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const statCards = user
    ? [
        { icon: Heart, label: 'Liked', value: mine.data?.likedCount },
        { icon: BarChart3, label: 'Plays', value: mine.data ? formatPlays(mine.data.playCount) : undefined },
        { icon: Clock, label: 'Minutes', value: mine.data?.minutesListened },
        { icon: ListMusic, label: 'Playlists', value: mine.data?.playlistCount },
      ]
    : [
        { icon: Music, label: 'Songs', value: catalog.data?.songCount },
        { icon: Heart, label: 'Liked', value: likedSongs.size },
        { icon: BarChart3, label: 'Total Plays', value: catalog.data ? formatPlays(catalog.data.totalPlays) : undefined },
        { icon: Clock, label: 'Hours', value: catalog.data ? `${Math.floor(catalog.data.totalDurationSeconds / 3600)}h` : undefined },
      ];

  const genres = user
    ? (mine.data?.topGenres ?? [])
    : (catalog.data?.genres ?? []).slice(0, 5);
  const maxCount = genres[0]?.count ?? 1;

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const session = await api.auth.changePassword({ currentPassword, newPassword });
      applySession(session);
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password changed. Other devices have been signed out.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not change password');
    } finally {
      setSaving(false);
    }
  };

  const logoutEverywhere = async () => {
    try {
      await api.auth.logoutAll();
    } catch {
      /* token may already be invalid — sign out locally regardless */
    }
    logout();
    toast.success('Signed out on all devices');
    navigate('/home');
  };

  // A stored token is still being verified: don't flash the guest view ("Sign in…") meanwhile.
  if (sessionLoading) {
    return (
      <div className="p-6 lg:p-8 max-w-[1400px]" aria-busy="true">
        <div className="flex items-center gap-6 mb-10">
          <Skeleton className="h-24 w-24 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-[1400px]">
      {/* Profile header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-6 mb-10">
        <div className="h-24 w-24 rounded-full gradient-primary flex items-center justify-center">
          <User className="h-10 w-10 text-primary-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="font-heading text-3xl font-bold text-foreground flex items-center gap-2">
            {user?.username ?? 'Listener'}
            {user?.role === 'admin' && <ShieldCheck className="h-6 w-6 text-primary" aria-label="Admin" />}
          </h1>
          <p className="text-muted-foreground">
            {user ? `${user.email} · ` : ''}Theme: <span className="text-primary">{themeConfig.name}</span>
          </p>
        </div>
        {user ? (
          <div className="flex gap-2">
            <button
              onClick={() => {
                logout();
                toast.success('Signed out');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface text-sm text-foreground hover:bg-surface-hover transition-colors"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90"
          >
            <LogIn className="h-4 w-4" /> Sign in to save your music
          </Link>
        )}
      </motion.div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="rounded-xl bg-card p-5"
          >
            <stat.icon className="h-5 w-5 text-primary mb-3" />
            {stat.value === undefined ? (
              <Skeleton className="h-8 w-16 mb-1" />
            ) : (
              <p className="font-heading text-2xl font-bold text-foreground">{stat.value}</p>
            )}
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      <AuraCard />

      {/* Top genres */}
      <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mb-10">
        <h2 className="font-heading text-xl font-bold text-foreground mb-4">{user ? 'Your Top Genres' : 'Top Genres'}</h2>
        {genres.length === 0 && (
          <p className="text-sm text-muted-foreground">Play and like some songs to see your taste profile here.</p>
        )}
        <div className="space-y-3">
          {genres.map(({ genre, count }, i) => (
            <div key={genre} className="flex items-center gap-4">
              <span className="text-sm font-medium text-foreground w-40 truncate">{genre}</span>
              <div className="flex-1 h-2 bg-surface rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(count / maxCount) * 100}%` }}
                  transition={{ delay: 0.5 + i * 0.1, duration: 0.6 }}
                  className="h-full gradient-primary rounded-full"
                />
              </div>
              <span className="text-xs text-muted-foreground w-8 text-right">{count}</span>
            </div>
          ))}
        </div>
      </motion.section>

      {user && (
        <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mb-10 rounded-2xl glass-card p-6">
          <h2 className="font-heading text-xl font-bold text-foreground mb-4">Account security</h2>
          <form onSubmit={changePassword} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] items-end">
            <div className="space-y-2">
              <Label htmlFor="current-password">Current password</Label>
              <Input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input id="new-password" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
            </div>
            <button type="submit" disabled={saving} className="px-5 py-2 h-10 rounded-full bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
              {saving ? 'Saving…' : 'Change password'}
            </button>
          </form>
          <button onClick={logoutEverywhere} className="mt-4 text-sm text-muted-foreground hover:text-destructive underline-offset-4 hover:underline">
            Sign out of all devices
          </button>
        </motion.section>
      )}

      {/* Gesture guide */}
      <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="rounded-2xl glass-card p-6">
        <h2 className="font-heading text-xl font-bold text-foreground mb-4">Gesture Controls</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { gesture: 'Swipe Right →', action: 'Like song', emoji: '❤️' },
            { gesture: 'Swipe Left ←', action: 'Skip, or remove from queue', emoji: '⏭' },
            { gesture: 'Swipe Up ↑', action: 'Add to queue', emoji: '➕' },
            { gesture: 'Press ?', action: 'See keyboard shortcuts', emoji: '⌨️' },
          ].map(item => (
            <div key={item.gesture} className="flex items-center gap-3 p-3 rounded-lg bg-surface">
              <span className="text-xl">{item.emoji}</span>
              <div>
                <p className="text-sm font-medium text-foreground">{item.gesture}</p>
                <p className="text-xs text-muted-foreground">{item.action}</p>
              </div>
            </div>
          ))}
        </div>
      </motion.section>
    </div>
  );
};

export default Profile;
