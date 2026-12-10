import { NavLink } from 'react-router-dom';
import { History, LayoutDashboard, LogOut, Plus } from 'lucide-react';
import { useAuth, useLogout } from '../../hooks/useAuth.js';
import { useUiStore } from '../../store/uiStore.js';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/analyses/new', label: 'New analysis', icon: Plus },
  { to: '/history', label: 'History', icon: History },
];

export function Sidebar() {
  const { data: user } = useAuth();
  const logout = useLogout();
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);

  return (
    <aside
      className={`${sidebarOpen ? 'flex' : 'hidden'} w-full flex-col justify-between border-b p-4 md:flex md:w-60 md:shrink-0 md:border-r md:border-b-0`}
      style={{
        backgroundColor: 'var(--rl-bg-surface)',
        borderColor: 'var(--rl-border-subtle)',
      }}
    >
      <nav className="space-y-1" aria-label="Workspace navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium"
            style={({ isActive }) => ({
              backgroundColor: isActive ? 'var(--rl-accent-soft)' : 'transparent',
              color: isActive ? 'var(--rl-accent)' : 'var(--rl-text-primary)',
            })}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {user && (
        <div
          className="mt-4 flex items-center justify-between gap-3 border-t pt-4"
          style={{ borderColor: 'var(--rl-border-subtle)' }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt=""
                className="h-8 w-8 shrink-0 rounded-full border"
                style={{ borderColor: 'var(--rl-border-subtle)' }}
              />
            ) : (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--rl-bg-elevated)',
                  color: 'var(--rl-text-primary)',
                }}
              >
                {user.githubLogin.slice(0, 2).toUpperCase()}
              </div>
            )}
            <span className="truncate text-sm font-medium">@{user.githubLogin}</span>
          </div>

          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium disabled:opacity-60"
            style={{
              backgroundColor: 'var(--rl-bg-elevated)',
              borderColor: 'var(--rl-border-subtle)',
              color: 'var(--rl-text-primary)',
            }}
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      )}
    </aside>
  );
}
