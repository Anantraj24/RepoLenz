import { Handle, Position } from '@xyflow/react';

export function DependencyNode({ data }) {
  const parts = String(data.path || '').split('/');
  const fileName = parts[parts.length - 1] || data.path;
  const folder = parts.length > 1 ? parts.slice(0, -1).join('/') : '.';

  const borderColor = data.isSelected
    ? 'var(--rl-accent)'
    : data.isHighlighted || data.inCycle
      ? 'var(--rl-status-warn)'
      : 'var(--rl-border-subtle)';

  return (
    <div
      className="w-[220px] rounded-md border px-3 py-2 text-left shadow-sm"
      style={{
        backgroundColor: 'var(--rl-bg-surface)',
        borderColor,
        borderWidth: data.isSelected || data.isHighlighted ? '2px' : '1px',
        color: 'var(--rl-text-primary)',
      }}
    >
      <Handle type="target" position={Position.Left} />
      <div className="truncate font-mono text-xs font-semibold" title={data.path}>
        {fileName}
      </div>
      <div className="truncate font-mono text-[11px]" style={{ color: 'var(--rl-text-secondary)' }}>
        {folder}
      </div>
      <div
        className="mt-1 flex items-center justify-between text-[11px] tabular-nums"
        style={{ color: 'var(--rl-text-secondary)' }}
      >
        <span>{data.lines ?? 0} lines</span>
        <span>
          {data.complexity === null || data.complexity === undefined
            ? 'no fn'
            : `cc ${data.complexity}`}
        </span>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
