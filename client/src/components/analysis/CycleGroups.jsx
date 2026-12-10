import { Card } from '../common/Card.jsx';
import { Badge } from '../common/Badge.jsx';

export function CycleGroups({ cycleGroups = [], activeIndex = null, onSelectCycle = null }) {
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Tarjan SCC cycle groups</h3>
        <Badge tone={cycleGroups.length > 0 ? 'warn' : 'ok'}>
          {cycleGroups.length} group{cycleGroups.length === 1 ? '' : 's'}
        </Badge>
      </div>

      {cycleGroups.length === 0 ? (
        <p className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
          No strongly connected import cycles detected among successfully analyzed files.
        </p>
      ) : (
        <ul className="space-y-2">
          {cycleGroups.map((group, idx) => {
            const isActive = activeIndex === idx;
            return (
              <li key={group.join('|')}>
                <button
                  type="button"
                  onClick={() => onSelectCycle?.(isActive ? null : idx)}
                  className="w-full rounded-md border p-2.5 text-left text-xs transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--rl-accent-soft)' : 'var(--rl-bg-elevated)',
                    borderColor: isActive ? 'var(--rl-accent)' : 'var(--rl-border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 font-medium">
                    <span>
                      {group.length === 1
                        ? `Self-loop (${group[0]})`
                        : `Cycle group #${idx + 1} (${group.length} modules)`}
                    </span>
                    <span style={{ color: 'var(--rl-accent)' }}>
                      {isActive ? 'Showing' : 'Highlight'}
                    </span>
                  </div>
                  <div
                    className="mt-1 break-all font-mono text-[11px]"
                    style={{ color: 'var(--rl-text-secondary)' }}
                  >
                    {group.join(' , ')}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
