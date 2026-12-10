import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { useUiStore } from '../../store/uiStore.js';

export function Header() {
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const { data: user } = useAuth();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const isDark = theme === 'dark';

  return (
    <header
      className="border-b px-4 py-3 sm:px-6"
      style={{
        backgroundColor: 'var(--rl-bg-surface)',
        borderColor: 'var(--rl-border-subtle)',
      }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          {user && (
            <button
              type="button"
              onClick={toggleSidebar}
              className="inline-flex items-center justify-center rounded-md border p-1.5 md:hidden"
              style={{
                backgroundColor: 'var(--rl-bg-elevated)',
                borderColor: 'var(--rl-border-subtle)',
                color: 'var(--rl-text-primary)',
              }}
              aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={sidebarOpen}
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          )}

          <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <img src="/favicon.svg" alt="" className="h-7 w-7 rounded" />
            <span className="text-base" style={{ color: 'var(--rl-text-primary)' }}>
              RepoLenz
            </span>
          </Link>
        </div>

        <nav className="flex items-center gap-3" aria-label="Primary navigation">
          <Link
            to="/"
            className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
            style={{ color: 'var(--rl-text-secondary)' }}
          >
            Overview
          </Link>
          {user ? (
            <Link
              to="/dashboard"
              className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
              style={{ color: 'var(--rl-text-primary)' }}
            >
              Dashboard
            </Link>
          ) : (
            <Link
              to="/login"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-white transition-colors"
              style={{ backgroundColor: 'var(--rl-accent)' }}
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: 'var(--rl-bg-elevated)',
              borderColor: 'var(--rl-border-subtle)',
              color: 'var(--rl-text-primary)',
            }}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
