import { useAuth } from '../hooks/useAuth.js';

export function DashboardPage() {
  const { data: user } = useAuth();

  return (
    <div className="space-y-6">
      <section
        className="rounded-lg border p-6"
        style={{
          backgroundColor: 'var(--rl-bg-surface)',
          borderColor: 'var(--rl-border-subtle)',
        }}
      >
        <h1 className="text-xl font-semibold tracking-tight">Signed in as @{user?.githubLogin}</h1>
        <p className="mt-2 text-sm leading-6" style={{ color: 'var(--rl-text-secondary)' }}>
          Your GitHub OAuth session is active and protected by same-origin validation and HTTP-only
          cookies. Repository analysis creation and saved report history will connect here once
          Phases P2–P5 are completed.
        </p>
      </section>
    </div>
  );
}
