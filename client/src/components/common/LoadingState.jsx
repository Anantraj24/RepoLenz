import { Loader2 } from 'lucide-react';

export function LoadingState({ title = 'Loading...', detail = '' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-lg border px-6 py-12 text-center"
      style={{
        backgroundColor: 'var(--rl-bg-surface)',
        borderColor: 'var(--rl-border-subtle)',
      }}
    >
      <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--rl-accent)' }} />
      <p className="mt-3 text-sm font-medium">{title}</p>
      {detail && (
        <p
          className="mt-1 max-w-md text-xs leading-5"
          style={{ color: 'var(--rl-text-secondary)' }}
        >
          {detail}
        </p>
      )}
    </div>
  );
}
