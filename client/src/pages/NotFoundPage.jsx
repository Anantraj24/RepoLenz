import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section
      className="mx-auto max-w-lg rounded-lg border p-6 text-center"
      style={{
        backgroundColor: 'var(--rl-bg-surface)',
        borderColor: 'var(--rl-border-subtle)',
      }}
    >
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm" style={{ color: 'var(--rl-text-secondary)' }}>
        The route you requested does not exist in this workspace.
      </p>
      <Link
        to="/"
        className="mt-4 inline-block rounded-md px-4 py-2 text-sm font-medium text-white"
        style={{ backgroundColor: 'var(--rl-accent)' }}
      >
        Return to overview
      </Link>
    </section>
  );
}
