import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '../common/Card.jsx';

export function ComplexityChart({ files = [] }) {
  const chartData = files
    .filter((f) => f.status === 'analyzed' && typeof f.complexity === 'number')
    .sort((a, b) => b.complexity - a.complexity)
    .slice(0, 12)
    .map((f) => {
      const parts = f.path.split('/');
      return {
        name: parts[parts.length - 1] || f.path,
        fullPath: f.path,
        complexity: f.complexity,
      };
    });

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Max estimated complexity by file</h2>
          <p className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
            Top analyzed files by per-function cyclomatic complexity estimate (threshold &gt; 10
            flagged).
          </p>
        </div>
      </div>

      {chartData.length === 0 ? (
        <p className="py-6 text-sm" style={{ color: 'var(--rl-text-secondary)' }}>
          No functions were parsed in analyzed files to chart complexity.
        </p>
      ) : (
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height={240} minWidth={0}>
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: 'var(--rl-text-secondary)' }}
                interval={0}
                angle={-20}
                textAnchor="end"
                height={50}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: 'var(--rl-text-secondary)' }}
              />
              <Tooltip
                formatter={(value) => [`${value}`, 'Max complexity']}
                labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullPath || _label}
                contentStyle={{
                  backgroundColor: 'var(--rl-bg-surface)',
                  borderColor: 'var(--rl-border-subtle)',
                  color: 'var(--rl-text-primary)',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="complexity" radius={[4, 4, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.fullPath} fill={entry.complexity > 10 ? '#f59e0b' : '#6366f1'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
