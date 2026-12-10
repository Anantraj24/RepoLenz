import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useAnalysesList, useDeleteAnalysis } from '../hooks/useAnalyses.js';
import { Card } from '../components/common/Card.jsx';
import { Badge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { formatDateTime, formatShortSha } from '../utils/format.js';

const PAGE_LIMIT = 10;

export function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const parsedPage = Math.max(1, Number(searchParams.get('page')) || 1);
  const [pendingDelete, setPendingDelete] = useState(null);

  const listQuery = useAnalysesList({ page: parsedPage, limit: PAGE_LIMIT });
  const deleteMutation = useDeleteAnalysis();

  const items = listQuery.data?.items || [];
  const total = listQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  function goToPage(nextPage) {
    setSearchParams({ page: String(nextPage) }, { replace: true });
  }

  function handleConfirmDelete() {
    if (!pendingDelete) return;
    deleteMutation.mutate(pendingDelete.id, {
      onSuccess: () => {
        setPendingDelete(null);
      },
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Saved report history</h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--rl-text-secondary)' }}>
            Reopen or remove your saved static-analysis reports (up to 20 saved reports per
            account).
          </p>
        </div>
        <Link to="/analyses/new">
          <Button type="button">
            <Plus className="h-4 w-4" />
            <span>New analysis</span>
          </Button>
        </Link>
      </div>

      {deleteMutation.isError && (
        <ErrorState title="Could not delete report" message={deleteMutation.error?.message} />
      )}

      {listQuery.isPending ? (
        <LoadingState title="Loading report history..." />
      ) : listQuery.isError ? (
        <ErrorState
          title="Could not load history"
          message={listQuery.error?.message}
          retryAfter={listQuery.error?.retryAfter}
          onRetry={() => listQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No reports found"
          description="Run your first repository scan to inspect health scores, dependency cycles, and complexity."
          action={
            <Link to="/analyses/new">
              <Button type="button">Analyze a repository</Button>
            </Link>
          }
        />
      ) : (
        <Card className="space-y-4">
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-md border p-4"
                style={{
                  backgroundColor: 'var(--rl-bg-elevated)',
                  borderColor: 'var(--rl-border-subtle)',
                }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/analyses/${item.id}`}
                      className="truncate text-sm font-semibold underline-offset-2 hover:underline"
                    >
                      {item.repository?.fullName}
                    </Link>
                    <Badge tone={item.status === 'complete' ? 'ok' : 'warn'}>{item.status}</Badge>
                    {item.score?.provisional && <Badge tone="warn">provisional</Badge>}
                  </div>
                  <div
                    className="flex flex-wrap items-center gap-3 text-xs"
                    style={{ color: 'var(--rl-text-secondary)' }}
                  >
                    <span className="font-mono">{formatShortSha(item.repository?.commitSha)}</span>
                    <span className="tabular-nums">
                      Score:{' '}
                      {item.score?.value === null || item.score?.value === undefined
                        ? 'N/A'
                        : `${item.score.value}/100`}
                    </span>
                    <span className="tabular-nums">
                      {item.coverage?.analyzedFiles ?? 0}/{item.coverage?.eligibleFiles ?? 0} files
                    </span>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link to={`/analyses/${item.id}`}>
                    <Button variant="secondary" size="sm">
                      Open report
                    </Button>
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPendingDelete(item)}
                    aria-label={`Delete report for ${item.repository?.fullName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div
            className="flex items-center justify-between border-t pt-3 text-xs"
            style={{ borderColor: 'var(--rl-border-subtle)' }}
          >
            <span style={{ color: 'var(--rl-text-secondary)' }}>
              Page <strong className="tabular-nums">{parsedPage}</strong> of{' '}
              <strong className="tabular-nums">{totalPages}</strong> ({total} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => goToPage(parsedPage - 1)}
                disabled={parsedPage <= 1}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => goToPage(parsedPage + 1)}
                disabled={parsedPage >= totalPages}
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete saved report?"
        description={`This permanently deletes the saved report for ${pendingDelete?.repository?.fullName || 'this repository'} (${formatShortSha(pendingDelete?.repository?.commitSha)}).`}
        confirmLabel="Delete report"
        busy={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
