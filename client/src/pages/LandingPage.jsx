import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, FileCode2, GitFork, Layers, ShieldCheck, AlertCircle } from 'lucide-react';
import { httpGet } from '../api/http.js';
import { useAuth } from '../hooks/useAuth.js';

const CAPABILITIES = [
  {
    icon: GitFork,
    title: 'Import graph & Tarjan cycles',
    description:
      'Maps relative module edges across analyzed JS/JSX/TS/TSX files and identifies strongly connected component cycles.',
  },
  {
    icon: Layers,
    title: 'Per-function complexity',
    description:
      'Estimates cyclomatic complexity per function using Babel AST traversal without running repository code.',
  },
  {
    icon: FileCode2,
    title: 'Unused import & dependency candidates',
    description:
      'Checks binding references for unused imports and compares runtime dependencies only when coverage is complete.',
  },
  {
    icon: ShieldCheck,
    title: 'Explicit coverage boundaries',
    description:
      'Caps scans at 40 source files and 25 seconds, marking truncated, skipped, or provisional scores transparently.',
  },
];

export function LandingPage() {
  const { data: user } = useAuth();
  const healthQuery = useQuery({
    queryKey: ['api-health'],
    queryFn: () => httpGet('/health'),
    retry: false,
  });

  return (
    <div className="space-y-8">
      <section
        className="rounded-lg border p-6 sm:p-8"
        style={{
          backgroundColor: 'var(--rl-bg-surface)',
          borderColor: 'var(--rl-border-subtle)',
        }}
      >
        <div className="max-w-3xl space-y-4">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Explainable static analysis for public JavaScript and TypeScript repositories
          </h1>
          <p
            className="text-sm leading-6 sm:text-base"
            style={{ color: 'var(--rl-text-secondary)' }}
          >
            Inspect module dependencies, circular imports, per-function complexity, and coverage
            limits on an immutable commit without executing repository code.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={user ? '/dashboard' : '/login'}
              className="rounded-md px-4 py-2 text-sm font-medium text-white transition-colors"
              style={{ backgroundColor: 'var(--rl-accent)' }}
            >
              {user ? 'Open dashboard' : 'Sign in with GitHub'}
            </Link>

            <div
              className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--rl-bg-elevated)',
                borderColor: 'var(--rl-border-subtle)',
              }}
            >
              {healthQuery.isPending && (
                <span style={{ color: 'var(--rl-text-secondary)' }}>Checking API health...</span>
              )}
              {healthQuery.isSuccess && (
                <>
                  <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--rl-status-ok)' }} />
                  <span>API ready ({healthQuery.data.status})</span>
                </>
              )}
              {healthQuery.isError && (
                <>
                  <AlertCircle className="h-4 w-4" style={{ color: 'var(--rl-status-warn)' }} />
                  <span style={{ color: 'var(--rl-text-secondary)' }}>
                    API offline or database unconfigured: {healthQuery.error.message}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="capabilities-heading" className="space-y-4">
        <h2 id="capabilities-heading" className="text-lg font-semibold">
          Supported v1 analysis scope
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {CAPABILITIES.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-lg border p-5"
              style={{
                backgroundColor: 'var(--rl-bg-surface)',
                borderColor: 'var(--rl-border-subtle)',
              }}
            >
              <div className="flex items-start gap-3">
                <Icon className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--rl-accent)' }} />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="text-sm leading-6" style={{ color: 'var(--rl-text-secondary)' }}>
                    {description}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
