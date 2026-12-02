import { useState } from 'react';
import { Lock, Trees } from 'lucide-react';
import { api } from '../api/client';

interface LoginGateProps {
  appTitle: string;
  onSuccess: () => Promise<void>;
}

export function LoginGate({ appTitle, onSuccess }: LoginGateProps) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.login(password);
      await onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="flex h-[100dvh] items-center justify-center bg-[var(--bg-canvas)] px-4"
      data-testid="login-gate"
    >
      <div className="w-full max-w-sm rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-primary)] text-white">
          <Trees className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-center text-xl font-bold text-[var(--text-primary)]">
          {appTitle}
        </h1>
        <p className="mt-1 text-center text-xs text-[var(--text-muted)]">
          This park log is locked. Enter the admin password to continue.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="password"
              data-testid="login-gate-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              autoFocus
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[var(--brand-primary)]"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            data-testid="login-gate-submit"
            disabled={loading || !password}
            className="w-full rounded-xl bg-[var(--brand-primary)] py-2.5 text-sm font-bold text-white hover:bg-[var(--brand-deep)] disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
