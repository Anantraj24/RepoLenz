import { Card } from '../common/Card.jsx';
import { Badge } from '../common/Badge.jsx';

export function HealthScore({ score }) {
  if (!score) {
    return null;
  }

  const value = score.value;
  const scoreTone =
    value === null ? 'neutral' : value >= 80 ? 'ok' : value >= 55 ? 'warn' : 'danger';

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Health score ({score.version} heuristic)</h2>
          <p className="mt-1 text-xs leading-5" style={{ color: 'var(--rl-text-secondary)' }}>
            Project-defined static-analysis heuristic starting at 100. Not a security audit or
            runtime correctness guarantee.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {score.provisional && <Badge tone="warn">Provisional</Badge>}
          <Badge tone={scoreTone}>
            <span className="text-sm font-semibold tabular-nums">
              {value === null ? 'Unavailable' : `${value} / 100`}
            </span>
          </Badge>
        </div>
      </div>

      {Array.isArray(score.deductions) && score.deductions.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr
                className="border-b"
                style={{
                  borderColor: 'var(--rl-border-subtle)',
                  color: 'var(--rl-text-secondary)',
                }}
              >
                <th className="py-2 pr-3 font-medium">Rule</th>
                <th className="py-2 pr-3 font-medium">Observed</th>
                <th className="py-2 pr-3 font-medium">Deduction</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {score.deductions.map((item) => (
                <tr
                  key={item.ruleId}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--rl-border-subtle)' }}
                >
                  <td className="py-2 pr-3 font-mono">{item.ruleId}</td>
                  <td className="py-2 pr-3 tabular-nums">
                    {item.available ? item.count : 'Unavailable'}
                  </td>
                  <td className="py-2 pr-3 tabular-nums">
                    {item.available ? `-${item.points} (max ${item.maxPoints})` : 'Not scored'}
                  </td>
                  <td className="py-2">
                    <Badge tone={item.available ? 'neutral' : 'warn'}>
                      {item.available ? 'Evaluated' : 'Skipped'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {Array.isArray(score.unavailableRules) && score.unavailableRules.length > 0 && (
        <p className="text-xs" style={{ color: 'var(--rl-status-warn)' }}>
          Unavailable rules excluded from score deductions (never treated as zero issues):{' '}
          <span className="font-mono">{score.unavailableRules.join(', ')}</span>
        </p>
      )}
    </Card>
  );
}
