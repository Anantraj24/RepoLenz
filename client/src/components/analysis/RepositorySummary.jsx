import { ExternalLink, GitBranch, GitCommitHorizontal, GitFork, Star } from 'lucide-react';
import { Card } from '../common/Card.jsx';
import { Badge } from '../common/Badge.jsx';
import { ExportMenu } from './ExportMenu.jsx';
import { formatDateTime, formatNumber, formatShortSha } from '../../utils/format.js';

const STATUS_TONE = {
  complete: 'ok',
  partial: 'warn',
  unsupported: 'danger',
};

export function RepositorySummary({ report }) {
  const repo = report?.repository;
  if (!repo) {
    return null;
  }

  return (
    <Card>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="truncate text-xl font-semibold tracking-tight">{repo.fullName}</h1>
            <Badge tone={STATUS_TONE[report.status] || 'neutral'}>{report.status}</Badge>
            <Badge tone="neutral">Analyzer {report.analyzerVersion}</Badge>
            {repo.primaryLanguage && <Badge tone="accent">{repo.primaryLanguage}</Badge>}
          </div>

          {repo.description && (
            <p
              className="max-w-3xl text-sm leading-6"
              style={{ color: 'var(--rl-text-secondary)' }}
            >
              {repo.description}
            </p>
          )}

          <div
            className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs"
            style={{ color: 'var(--rl-text-secondary)' }}
          >
            <span className="inline-flex items-center gap-1.5 font-mono">
              <GitBranch className="h-3.5 w-3.5" />
              {repo.defaultBranch}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono" title={repo.commitSha}>
              <GitCommitHorizontal className="h-3.5 w-3.5" />
              {formatShortSha(repo.commitSha)}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Star className="h-3.5 w-3.5" />
              {formatNumber(repo.stars)}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <GitFork className="h-3.5 w-3.5" />
              {formatNumber(repo.forks)}
            </span>
            <span>Analyzed {formatDateTime(report.createdAt)}</span>
            <a
              href={repo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium underline"
              style={{ color: 'var(--rl-accent)' }}
            >
              <span>GitHub</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="shrink-0">
          <ExportMenu report={report} />
        </div>
      </div>
    </Card>
  );
}
