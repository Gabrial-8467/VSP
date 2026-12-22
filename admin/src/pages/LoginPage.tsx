import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getApiErrorMessage } from '../lib/api';
import { isAllowedAdminRole, setAuthSession } from '../lib/auth';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.post('/auth/login', {
        email: email.trim(),
        password,
      });
      const payload = res.data?.data ?? res.data;
      const tokens = payload?.tokens ?? payload;
      const accessToken = tokens?.accessToken as string | undefined;
      const refreshToken = tokens?.refreshToken as string | undefined;
      const user = payload?.user as
        | { id?: string; email?: string; roles?: string[]; role?: string }
        | undefined;

      if (!accessToken || !refreshToken || !user?.id || !user?.email) {
        setError('Invalid login response from server.');
        return;
      }

      const adminRole =
        user.roles?.find((r) => isAllowedAdminRole(r)) ??
        (isAllowedAdminRole(user.role) ? user.role : undefined);

      if (!adminRole) {
        setError('Access denied: Admin or Content Manager role required.');
        return;
      }

      setAuthSession(accessToken, refreshToken, {
        id: user.id,
        email: user.email,
        role: adminRole,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/70 p-8 shadow-xl">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-black tracking-widest text-red-500">
            CINÉ
          </h1>
          <p className="mt-1 text-sm text-zinc-400">Admin Panel Sign In</p>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-300">
              Email
            </label>
            <input
              type="email"
              required
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-zinc-300">
              Password
            </label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-red-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
