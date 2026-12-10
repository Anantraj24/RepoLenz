import { Badge } from '../common/Badge.jsx';
import { Card } from '../common/Card.jsx';
import { EmptyState } from '../common/EmptyState.jsx';

const SEVERITY_TONE = {
  high: 'danger',
  medium: 'warn',
  low: 'accent',
  info: 'neutral',
};

export function IssueTable({ issues = [], totalCount = 0, issuesOmitted = 0 }) {
  if (issues.length === 0) {
    return (
      <EmptyState
        title="No matching issues"
        description={
          totalCount === 0
            ? 'No rule findings or parse warnings were recorded for this repository.'
            : 'No issues match your current severity, rule, or path filters.'
        }
      />
    );
  }

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span style={{ color: 'var(--rl-text-secondary)' }}>
          Showing <strong className="tabular-nums">{issues.length}</strong> of{' '}
          <strong className="tabular-nums">{totalCount}</strong> recorded issue(s)
        </span>
        {issuesOmitted > 0 && (
          <span style={{ color: 'var(--rl-status-warn)' }}>
            {issuesOmitted} additional issue(s) omitted by the 1 MiB storage limit
          </span>
        )}
      </div>

      <div className="space-y-3">
        {issues.map((issue) => (
          <article
            key={issue.id}
            className="rounded-md border p-4"
            style={{
              backgroundColor: 'var(--rl-bg-elevated)',
              borderColor: 'var(--rl-border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={SEVERITY_TONE[issue.severity] || 'neutral'}>{issue.severity}</Badge>
              <Badge tone="neutral">{issue.confidence}</Badge>
              <span className="font-mono text-xs font-medium">{issue.ruleId}</span>
              {issue.path && (
                <span
                  className="break-all font-mono text-xs"
                  style={{ color: 'var(--rl-text-secondary)' }}
                >
                  {issue.path}
                  {issue.line ? `:${issue.line}` : ''}
                </span>
              )}
            </div>

            <h3 className="mt-2 text-sm font-semibold">{issue.title}</h3>
            <p className="mt-1 text-xs leading-5" style={{ color: 'var(--rl-text-secondary)' }}>
              {issue.message}
            </p>

            {issue.evidence && (
              <p
                className="mt-2 break-all rounded border px-2.5 py-1.5 font-mono text-[11px]"
                style={{
                  backgroundColor: 'var(--rl-bg-canvas)',
                  borderColor: 'var(--rl-border-subtle)',
                }}
              >
                Evidence: {issue.evidence}
              </p>
            )}

            <p className="mt-2 text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
              <strong style={{ color: 'var(--rl-text-primary)' }}>Recommendation:</strong>{' '}
              {issue.recommendation}
            </p>
          </article>
        ))}
      </div>
    </Card>
  );
}
