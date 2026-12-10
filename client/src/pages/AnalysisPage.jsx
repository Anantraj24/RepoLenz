import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAnalysisReport } from '../hooks/useAnalyses.js';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { Button } from '../components/common/Button.jsx';
import { RepositorySummary } from '../components/analysis/RepositorySummary.jsx';
import { HealthScore } from '../components/analysis/HealthScore.jsx';
import { CoverageNotice } from '../components/analysis/CoverageNotice.jsx';
import { MetricsGrid } from '../components/analysis/MetricsGrid.jsx';
import { ComplexityChart } from '../components/analysis/ComplexityChart.jsx';
import { Recommendations } from '../components/analysis/Recommendations.jsx';
import { DependencyGraph } from '../components/analysis/DependencyGraph.jsx';
import { IssueFilters } from '../components/analysis/IssueFilters.jsx';
import { IssueTable } from '../components/analysis/IssueTable.jsx';
import { FileTree } from '../components/analysis/FileTree.jsx';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'dependencies', label: 'Dependencies' },
  { id: 'issues', label: 'Issues' },
  { id: 'files', label: 'Files' },
];

const SEVERITY_RANK = { high: 0, medium: 1, low: 2, info: 3 };

export function AnalysisPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const reportQuery = useAnalysisReport(id);

  const [severityFilter, setSeverityFilter] = useState('all');
  const [ruleFilter, setRuleFilter] = useState('all');
  const [pathSearch, setPathSearch] = useState('');
  const [sortBy, setSortBy] = useState('severity');

  const rawTab = searchParams.get('tab') || 'overview';
  const activeTab = TABS.some((t) => t.id === rawTab) ? rawTab : 'overview';

  function selectTab(tabId) {
    setSearchParams({ tab: tabId }, { replace: true });
  }

  const report = reportQuery.data;

  const availableRules = useMemo(() => {
    const issues = report?.issues || [];
    return Array.from(new Set(issues.map((i) => i.ruleId))).sort();
  }, [report]);

  const filteredIssues = useMemo(() => {
    const list = report?.issues || [];
    const term = pathSearch.trim().toLowerCase();

    const matched = list.filter((issue) => {
      if (severityFilter !== 'all' && issue.severity !== severityFilter) {
        return false;
      }
      if (ruleFilter !== 'all' && issue.ruleId !== ruleFilter) {
        return false;
      }
      if (term && !(issue.path || '').toLowerCase().includes(term)) {
        return false;
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'path') {
        const pa = a.path || '';
        const pb = b.path || '';
        if (pa !== pb) return pa < pb ? -1 : 1;
        return (a.line ?? 0) - (b.line ?? 0);
      }
      if (sortBy === 'rule') {
        if (a.ruleId !== b.ruleId) return a.ruleId < b.ruleId ? -1 : 1;
        return (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
      }
      const sevDiff = (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
      if (sevDiff !== 0) return sevDiff;
      return (a.path || '').localeCompare(b.path || '');
    });
  }, [report, severityFilter, ruleFilter, pathSearch, sortBy]);

  if (reportQuery.isPending) {
    return <LoadingState title="Loading analysis report..." />;
  }

  if (reportQuery.isError) {
    return (
      <div className="space-y-4">
        <ErrorState
          title="Unable to load analysis report"
          message={reportQuery.error?.message}
          retryAfter={reportQuery.error?.retryAfter}
          onRetry={() => reportQuery.refetch()}
        />
        <Link to="/history">
          <Button variant="secondary" size="sm">
            Back to history
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <RepositorySummary report={report} />

      <div
        role="tablist"
        aria-label="Report sections"
        className="flex flex-wrap gap-2 border-b pb-3"
        style={{ borderColor: 'var(--rl-border-subtle)' }}
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => selectTab(tab.id)}
              className="rounded-md border px-3.5 py-1.5 text-sm font-medium transition-colors"
              style={{
                backgroundColor: isActive ? 'var(--rl-accent)' : 'var(--rl-bg-surface)',
                borderColor: isActive ? 'var(--rl-accent)' : 'var(--rl-border-subtle)',
                color: isActive ? '#ffffff' : 'var(--rl-text-primary)',
              }}
            >
              {tab.label}
              {tab.id === 'issues' && (
                <span className="ml-1.5 text-xs opacity-85 tabular-nums">
                  ({report.totalIssuesCount ?? report.issues?.length ?? 0})
                </span>
              )}
              {tab.id === 'files' && (
                <span className="ml-1.5 text-xs opacity-85 tabular-nums">
                  ({report.files?.length ?? 0})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <HealthScore score={report.score} />
            <CoverageNotice coverage={report.coverage} issuesOmitted={report.issuesOmitted} />
          </div>
          <MetricsGrid metrics={report.metrics} />
          <ComplexityChart files={report.files} />
          <Recommendations recommendations={report.recommendations} />
        </div>
      )}

      {activeTab === 'dependencies' && <DependencyGraph graph={report.graph} />}

      {activeTab === 'issues' && (
        <div className="space-y-4">
          <IssueFilters
            severity={severityFilter}
            ruleId={ruleFilter}
            pathSearch={pathSearch}
            sortBy={sortBy}
            availableRules={availableRules}
            onSeverityChange={setSeverityFilter}
            onRuleChange={setRuleFilter}
            onPathChange={setPathSearch}
            onSortChange={setSortBy}
            onReset={() => {
              setSeverityFilter('all');
              setRuleFilter('all');
              setPathSearch('');
              setSortBy('severity');
            }}
          />
          <IssueTable
            issues={filteredIssues}
            totalCount={report.totalIssuesCount ?? report.issues?.length ?? 0}
            issuesOmitted={report.issuesOmitted}
          />
        </div>
      )}

      {activeTab === 'files' && (
        <div className="space-y-4">
          <FileTree files={report.files} coverage={report.coverage} />
          <CoverageNotice coverage={report.coverage} issuesOmitted={report.issuesOmitted} />
        </div>
      )}
    </div>
  );
}
