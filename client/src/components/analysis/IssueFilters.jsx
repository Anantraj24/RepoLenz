import { Button } from '../common/Button.jsx';
import { Card } from '../common/Card.jsx';

export function IssueFilters({
  severity,
  ruleId,
  pathSearch,
  sortBy,
  availableRules = [],
  onSeverityChange,
  onRuleChange,
  onPathChange,
  onSortChange,
  onReset,
}) {
  const hasActiveFilters =
    severity !== 'all' || ruleId !== 'all' || pathSearch.trim() !== '' || sortBy !== 'severity';

  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label htmlFor="filter-severity" className="block text-xs font-medium">
            Severity
          </label>
          <select
            id="filter-severity"
            value={severity}
            onChange={(e) => onSeverityChange(e.target.value)}
            className="mt-1 w-full rounded-md border px-2.5 py-1.5 text-sm"
            style={{
              backgroundColor: 'var(--rl-bg-canvas)',
              borderColor: 'var(--rl-border-subtle)',
              color: 'var(--rl-text-primary)',
            }}
          >
            <option value="all">All severities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
            <option value="info">Info</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-rule" className="block text-xs font-medium">
            Rule ID
          </label>
          <select
            id="filter-rule"
            value={ruleId}
            onChange={(e) => onRuleChange(e.target.value)}
            className="mt-1 w-full rounded-md border px-2.5 py-1.5 text-sm"
            style={{
              backgroundColor: 'var(--rl-bg-canvas)',
              borderColor: 'var(--rl-border-subtle)',
              color: 'var(--rl-text-primary)',
            }}
          >
            <option value="all">All rules</option>
            {availableRules.map((rule) => (
              <option key={rule} value={rule}>
                {rule}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-path" className="block text-xs font-medium">
            Path contains
          </label>
          <input
            id="filter-path"
            type="search"
            placeholder="e.g. src/utils"
            value={pathSearch}
            onChange={(e) => onPathChange(e.target.value)}
            className="mt-1 w-full rounded-md border px-2.5 py-1.5 text-sm"
            style={{
              backgroundColor: 'var(--rl-bg-canvas)',
              borderColor: 'var(--rl-border-subtle)',
              color: 'var(--rl-text-primary)',
            }}
          />
        </div>

        <div>
          <label htmlFor="sort-issues" className="block text-xs font-medium">
            Sort by
          </label>
          <div className="mt-1 flex gap-2">
            <select
              id="sort-issues"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              className="w-full rounded-md border px-2.5 py-1.5 text-sm"
              style={{
                backgroundColor: 'var(--rl-bg-canvas)',
                borderColor: 'var(--rl-border-subtle)',
                color: 'var(--rl-text-primary)',
              }}
            >
              <option value="severity">Severity</option>
              <option value="path">File path</option>
              <option value="rule">Rule ID</option>
            </select>
            {hasActiveFilters && (
              <Button variant="secondary" size="sm" onClick={onReset}>
                Reset
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
