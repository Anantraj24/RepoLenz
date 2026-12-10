import { Link } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { useAnalysesList } from '../hooks/useAnalyses.js';
import { Card } from '../components/common/Card.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { formatDateTime, formatNumber, formatShortSha } from '../utils/format.js';

export function DashboardPage() {
  const { data: user } = useAuth();
  const listQuery = useAnalysesList({ page: 1, limit: 10 });

  const items = listQuery.data?.items || [];
  const totalSaved = listQuery.data?.total ?? 0;

  const scoredReports = items.filter(
    (item) => typeof item.score?.value === 'number' && !Number.isNaN(item.score.value),
  );
  const averageRecentScore =
    scoredReports.length > 0
      ? Math.round(
          (scoredReports.reduce((sum, item) => sum + item.score.value, 0) / scoredReports.length) *
            10,
        ) / 10
      : null;
  const recentFilesAnalyzed = items.reduce(
    (sum, item) => sum + (item.coverage?.analyzedFiles || 0),
    0,
  );
  const recentCycleGroups = items.reduce((sum, item) => sum + (item.metrics?.cycleGroups || 0), 0);

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Workspace for @{user?.githubLogin}
            </h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--rl-text-secondary)' }}>
              Run bounded static analysis on public JS/TS repositories and manage saved reports.
            </p>
          </div>
          <Link to="/analyses/new">
            <Button type="button">
              <Plus className="h-4 w-4" />
              <span>New analysis</span>
            </Button>
          </Link>
        </div>
      </Card>

      {listQuery.isPending ? (
        <LoadingState title="Loading saved reports..." />
      ) : listQuery.isError ? (
        <ErrorState
          title="Could not load saved reports"
          message={listQuery.error?.message}
          retryAfter={listQuery.error?.retryAfter}
          onRetry={() => listQuery.refetch()}
        />
      ) : (
        <>
          <section aria-label="Saved report summary">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card className="p-4">
                <dt className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
                  Saved reports (max 20)
                </dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatNumber(totalSaved)}
                </dd>
              </Card>
              <Card className="p-4">
                <dt className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
                  Avg score (recent {items.length})
                </dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">
                  {averageRecentScore === null ? 'N/A' : averageRecentScore}
                </dd>
              </Card>
              <Card className="p-4">
                <dt className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
                  Files analyzed (recent)
                </dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatNumber(recentFilesAnalyzed)}
                </dd>
              </Card>
              <Card className="p-4">
                <dt className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
                  Cycle groups (recent)
                </dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">
                  {formatNumber(recentCycleGroups)}
                </dd>
              </Card>
            </dl>
          </section>

          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Recent reports</h2>
              {totalSaved > 0 && (
                <Link
                  to="/history"
                  className="inline-flex items-center gap-1 text-xs font-medium"
                  style={{ color: 'var(--rl-accent)' }}
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>

            {items.length === 0 ? (
              <EmptyState
                title="No saved repository reports yet"
                description="Analyze a public GitHub JavaScript or TypeScript repository to generate your first explainable report."
                action={
                  <Link to="/analyses/new">
                    <Button type="button">Analyze a repository</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {items.slice(0, 5).map((item) => (
                  <Link
                    key={item.id}
                    to={`/analyses/${item.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3.5 transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--rl-bg-elevated)',
                      borderColor: 'var(--rl-border-subtle)',
                    }}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">{item.repository?.fullName}</span>
                        <Badge tone={item.status === 'complete' ? 'ok' : 'warn'}>
                          {item.status}
                        </Badge>
                        {item.score?.provisional && <Badge tone="warn">provisional</Badge>}
                      </div>
                      <div
                        className="flex flex-wrap items-center gap-3 text-xs"
                        style={{ color: 'var(--rl-text-secondary)' }}
                      >
                        <span className="font-mono">
                          {formatShortSha(item.repository?.commitSha)}
                        </span>
                        <span className="tabular-nums">
                          {item.coverage?.analyzedFiles ?? 0} analyzed files
                        </span>
                        <span>{formatDateTime(item.createdAt)}</span>
                      </div>
                    </div>

                    <div className="text-right tabular-nums">
                      <div className="text-sm font-semibold">
                        {item.score?.value === null || item.score?.value === undefined
                          ? 'N/A'
                          : `${item.score.value} / 100`}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--rl-text-secondary)' }}>
                        {item.analyzerVersion}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
