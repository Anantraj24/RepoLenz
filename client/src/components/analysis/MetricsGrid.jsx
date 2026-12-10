import { Card } from '../common/Card.jsx';
import { formatNumber } from '../../utils/format.js';

export function MetricsGrid({ metrics }) {
  if (!metrics) {
    return null;
  }

  const items = [
    { label: 'Analyzed files', value: formatNumber(metrics.analyzedFiles) },
    { label: 'Physical lines', value: formatNumber(metrics.physicalLines) },
    { label: 'Functions', value: formatNumber(metrics.functions) },
    { label: 'Imports', value: formatNumber(metrics.imports) },
    {
      label: 'Max complexity (est.)',
      value: metrics.maxComplexity === null ? 'N/A' : String(metrics.maxComplexity),
    },
    {
      label: 'Avg complexity (est.)',
      value: metrics.averageComplexity === null ? 'N/A' : String(metrics.averageComplexity),
    },
    { label: 'Cycle groups (SCC)', value: formatNumber(metrics.cycleGroups) },
  ];

  return (
    <Card>
      <h2 className="text-base font-semibold">Repository metrics</h2>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {items.map((item) => (
          <div
            key={item.label}
            className="rounded-md border p-3"
            style={{
              backgroundColor: 'var(--rl-bg-elevated)',
              borderColor: 'var(--rl-border-subtle)',
            }}
          >
            <dt className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
              {item.label}
            </dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
