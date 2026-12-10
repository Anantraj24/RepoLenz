const TONE_MAP = {
  ok: { color: 'var(--rl-status-ok)', borderColor: 'var(--rl-status-ok)' },
  warn: { color: 'var(--rl-status-warn)', borderColor: 'var(--rl-status-warn)' },
  danger: { color: 'var(--rl-status-danger)', borderColor: 'var(--rl-status-danger)' },
  accent: { color: 'var(--rl-accent)', borderColor: 'var(--rl-accent)' },
  neutral: { color: 'var(--rl-text-secondary)', borderColor: 'var(--rl-border-subtle)' },
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  const palette = TONE_MAP[tone] || TONE_MAP.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${className}`}
      style={{
        backgroundColor: 'var(--rl-bg-elevated)',
        color: palette.color,
        borderColor: palette.borderColor,
      }}
    >
      {children}
    </span>
  );
}
