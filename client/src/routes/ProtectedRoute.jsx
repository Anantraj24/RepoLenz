import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';

export function ProtectedRoute() {
  const location = useLocation();
  const { data: user, isPending, isError, error, refetch } = useAuth();

  if (isPending) {
    return (
      <div className="mx-auto max-w-md py-16 text-center" role="status" aria-live="polite">
        <p className="text-sm font-medium" style={{ color: 'var(--rl-text-secondary)' }}>
          Verifying session...
        </p>
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="mx-auto my-12 max-w-md rounded-lg border p-6 text-center"
        style={{
          backgroundColor: 'var(--rl-bg-surface)',
          borderColor: 'var(--rl-border-subtle)',
        }}
      >
        <h1 className="text-base font-semibold">Unable to verify authentication</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--rl-text-secondary)' }}>
          {error?.message || 'Unexpected session verification error.'}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 rounded-md px-4 py-2 text-sm font-medium text-white"
          style={{ backgroundColor: 'var(--rl-accent)' }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
