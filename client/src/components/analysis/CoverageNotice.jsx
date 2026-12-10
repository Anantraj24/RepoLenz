import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { Card } from '../common/Card.jsx';
import { Badge } from '../common/Badge.jsx';

const COVERAGE_META = {
  complete: {
    tone: 'ok',
    label: 'Complete supported scan',
    icon: CheckCircle2,
    note: 'All eligible JS/JSX/TS/TSX files within scan scope were parsed. Runtime behavior and dynamic paths are not executed.',
  },
  partial: {
    tone: 'warn',
    label: 'Partial coverage',
    icon: AlertTriangle,
    note: 'Some eligible files or tree entries could not be analyzed completely. Missing findings do not imply zero issues.',
  },
  unsupported: {
    tone: 'danger',
    label: 'Unsupported repository',
    icon: Info,
    note: 'No supported JavaScript or TypeScript source files were found within scan scope.',
  },
};

export function CoverageNotice({ coverage, issuesOmitted = 0 }) {
  if (!coverage) {
    return null;
  }

  const meta = COVERAGE_META[coverage.status] || COVERAGE_META.partial;
  const Icon = meta.icon;

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Icon
            className="mt-0.5 h-5 w-5 shrink-0"
            style={{
              color:
                meta.tone === 'ok'
                  ? 'var(--rl-status-ok)'
                  : meta.tone === 'warn'
                    ? 'var(--rl-status-warn)'
                    : 'var(--rl-status-danger)',
            }}
          />
          <div>
            <h2 className="text-base font-semibold">Scan coverage & boundaries</h2>
            <p className="mt-0.5 text-xs leading-5" style={{ color: 'var(--rl-text-secondary)' }}>
              {meta.note}
            </p>
          </div>
        </div>
        <Badge tone={meta.tone}>{meta.label}</Badge>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
        <div
          className="rounded-md border p-2.5"
          style={{
            backgroundColor: 'var(--rl-bg-elevated)',
            borderColor: 'var(--rl-border-subtle)',
          }}
        >
          <dt style={{ color: 'var(--rl-text-secondary)' }}>Eligible</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums">{coverage.eligibleFiles}</dd>
        </div>
        <div
          className="rounded-md border p-2.5"
          style={{
            backgroundColor: 'var(--rl-bg-elevated)',
            borderColor: 'var(--rl-border-subtle)',
          }}
        >
          <dt style={{ color: 'var(--rl-text-secondary)' }}>Attempted</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums">{coverage.attemptedFiles}</dd>
        </div>
        <div
          className="rounded-md border p-2.5"
          style={{
            backgroundColor: 'var(--rl-bg-elevated)',
            borderColor: 'var(--rl-border-subtle)',
          }}
        >
          <dt style={{ color: 'var(--rl-text-secondary)' }}>Analyzed</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums">{coverage.analyzedFiles}</dd>
        </div>
        <div
          className="rounded-md border p-2.5"
          style={{
            backgroundColor: 'var(--rl-bg-elevated)',
            borderColor: 'var(--rl-border-subtle)',
          }}
        >
          <dt style={{ color: 'var(--rl-text-secondary)' }}>Skipped</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums">{coverage.skippedFiles}</dd>
        </div>
        <div
          className="rounded-md border p-2.5"
          style={{
            backgroundColor: 'var(--rl-bg-elevated)',
            borderColor: 'var(--rl-border-subtle)',
          }}
        >
          <dt style={{ color: 'var(--rl-text-secondary)' }}>Parse failures</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums">{coverage.parseFailures}</dd>
        </div>
      </dl>

      {issuesOmitted > 0 && (
        <p className="text-xs font-medium" style={{ color: 'var(--rl-status-warn)' }}>
          {issuesOmitted} issue detail(s) omitted due to the 1 MiB report storage limit; score
          counts remain exact.
        </p>
      )}

      {Array.isArray(coverage.limitations) && coverage.limitations.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold">Recorded limitations</h3>
          <ul
            className="list-disc space-y-1 pl-5 text-xs leading-5"
            style={{ color: 'var(--rl-text-secondary)' }}
          >
            {coverage.limitations.map((item, idx) => (
              <li key={`${idx}-${item.slice(0, 24)}`}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
