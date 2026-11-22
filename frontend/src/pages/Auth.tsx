import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Disc3 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { registerFormSchema } from '@/lib/validation';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Mode = 'login' | 'register';

const Auth = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/home';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'register') {
      const parsed = registerFormSchema.safeParse({ username, email, password });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Please check the form');
        return;
      }
    }
    setSubmitting(true);
    try {
      const user = mode === 'login' ? await login(email, password) : await register(username, email, password);
      toast.success(mode === 'login' ? `Welcome back, ${user.username}!` : `Welcome to Aurolis, ${user.username}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background gradient-bg flex items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md rounded-2xl glass-card p-8">
        <Link to="/" className="flex items-center gap-2 mb-8">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-primary">
            <Disc3 className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-heading text-xl font-bold text-foreground">AURALIS</span>
        </Link>

        <h1 className="font-heading text-2xl font-bold text-foreground mb-1">{mode === 'login' ? 'Sign in' : 'Create your account'}</h1>
        <p className="text-sm text-muted-foreground mb-6">
          {mode === 'login' ? 'Your likes, playlists and history follow you everywhere.' : 'Save likes, build playlists and get picks made for you.'}
        </p>

        <form onSubmit={submit} className="space-y-4" noValidate>
          {mode === 'register' && (
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} required />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-full gradient-primary text-primary-foreground font-heading font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {submitting ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
            }}
            className="text-primary hover:underline"
          >
            {mode === 'login' ? 'Create one' : 'Sign in'}
          </button>
        </p>
        <p className="mt-3 text-center text-xs text-muted-foreground/70">
          Just looking? <Link to="/home" className="hover:underline">Continue without an account</Link>
        </p>
      </motion.div>
    </div>
  );
};

export default Auth;
