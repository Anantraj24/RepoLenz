export function EmptyState({ title, description, action = null }) {
  return (
    <div
      className="rounded-lg border px-6 py-10 text-center"
      style={{
        backgroundColor: 'var(--rl-bg-surface)',
        borderColor: 'var(--rl-border-subtle)',
      }}
    >
      <h2 className="text-base font-semibold">{title}</h2>
      {description && (
        <p
          className="mx-auto mt-1.5 max-w-md text-sm"
          style={{ color: 'var(--rl-text-secondary)' }}
        >
          {description}
        </p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
