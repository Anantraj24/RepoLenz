export function Input({ id, label, error, hint, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium">
          {label}
        </label>
      )}
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`w-full rounded-md border px-3 py-2 text-sm transition-colors ${className}`}
        style={{
          backgroundColor: 'var(--rl-bg-canvas)',
          borderColor: error ? 'var(--rl-status-danger)' : 'var(--rl-border-subtle)',
          color: 'var(--rl-text-primary)',
        }}
        {...props}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs" style={{ color: 'var(--rl-text-secondary)' }}>
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs"
          style={{ color: 'var(--rl-status-danger)' }}
        >
          {error}
        </p>
      )}
    </div>
  );
}
