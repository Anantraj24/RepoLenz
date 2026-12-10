import { AlertCircle } from 'lucide-react';
import { Button } from './Button.jsx';

export function ErrorState({
  title = 'Something went wrong',
  message = 'Unable to load the requested data.',
  retryAfter = null,
  onRetry = null,
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border p-5"
      style={{
        backgroundColor: 'var(--rl-bg-surface)',
        borderColor: 'var(--rl-status-danger)',
      }}
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0"
          style={{ color: 'var(--rl-status-danger)' }}
        />
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="text-sm" style={{ color: 'var(--rl-text-secondary)' }}>
            {message}
          </p>
          {retryAfter !== null && retryAfter > 0 && (
            <p className="text-xs font-medium" style={{ color: 'var(--rl-status-warn)' }}>
              Retry after approximately {retryAfter} second(s).
            </p>
          )}
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
