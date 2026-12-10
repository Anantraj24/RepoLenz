import { Card } from '../common/Card.jsx';
import { Badge } from '../common/Badge.jsx';

export function Recommendations({ recommendations = [] }) {
  return (
    <Card className="space-y-3">
      <h2 className="text-base font-semibold">Recommendations</h2>
      {recommendations.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--rl-text-secondary)' }}>
          No automated refactoring or rule recommendations were triggered for this scan.
        </p>
      ) : (
        <ul className="space-y-3">
          {recommendations.map((rec, index) => (
            <li
              key={`${rec.ruleId}-${index}`}
              className="rounded-md border p-3.5"
              style={{
                backgroundColor: 'var(--rl-bg-elevated)',
                borderColor: 'var(--rl-border-subtle)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{rec.title}</span>
                <Badge tone="neutral">{rec.ruleId}</Badge>
              </div>
              <p className="mt-1 text-xs leading-5" style={{ color: 'var(--rl-text-secondary)' }}>
                {rec.description}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
