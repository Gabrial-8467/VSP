import { Film, Clapperboard, LayoutGrid, LogOut } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { clearAuthSession, getStoredUser } from '../lib/auth';

export function AdminLayout() {
  const navigate = useNavigate();
  const user = getStoredUser();

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login', { replace: true });
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-red-600/20 text-red-400'
        : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
    }`;

  return (
    <div className="flex min-h-screen bg-zinc-950 text-zinc-100">
      <aside className="flex w-64 flex-col border-r border-zinc-800 bg-zinc-900/50 p-4">
        <div className="mb-8 flex items-center gap-2 px-2">
          <span className="text-xl font-black tracking-widest text-red-500">
            CINÉ
          </span>
          <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-300">
            ADMIN
          </span>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          <NavLink to="/" end className={navClass}>
            <LayoutGrid className="h-4 w-4" />
            Catalog
          </NavLink>
          <NavLink to="/movies/new" className={navClass}>
            <Film className="h-4 w-4" />
            Add Movie
          </NavLink>
          <NavLink to="/series/new" className={navClass}>
            <Clapperboard className="h-4 w-4" />
            Add Series
          </NavLink>
        </nav>

        <div className="border-t border-zinc-800 pt-4">
          {user && (
            <div className="mb-3 px-2">
              <p className="truncate text-xs font-medium text-zinc-200">
                {user.email}
              </p>
              <p className="text-[11px] text-zinc-500">{user.role}</p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-red-400"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-8">
        <Outlet />
      </main>
    </div>
  );
}
