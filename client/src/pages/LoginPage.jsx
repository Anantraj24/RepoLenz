import { Navigate, useSearchParams } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { GITHUB_AUTH_PATH } from '../api/auth.api.js';
import { useAuth } from '../hooks/useAuth.js';

function GitHubMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

const OAUTH_ERROR_MESSAGES = {
  invalid_state: 'Your GitHub login session expired or did not match. Please try signing in again.',
  oauth_failed: 'GitHub sign-in could not be completed. Please try again.',
};

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const { data: user, isPending } = useAuth();

  if (!isPending && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const errorCode = searchParams.get('error');
  const errorMessage = errorCode
    ? OAUTH_ERROR_MESSAGES[errorCode] || OAUTH_ERROR_MESSAGES.oauth_failed
    : '';

  return (
    <section
      className="mx-auto max-w-md rounded-lg border p-6 sm:p-8"
      style={{
        backgroundColor: 'var(--rl-bg-surface)',
        borderColor: 'var(--rl-border-subtle)',
      }}
    >
      <div className="space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">Sign in to RepoLenz</h1>
        <p className="text-sm leading-6" style={{ color: 'var(--rl-text-secondary)' }}>
          GitHub sign-in identifies your account to save and manage your own repository reports.
          RepoLenz requests only public identity access and never asks for private repository
          scopes.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border p-3 text-sm"
            style={{
              backgroundColor: 'var(--rl-bg-elevated)',
              borderColor: 'var(--rl-status-danger)',
              color: 'var(--rl-status-danger)',
            }}
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <a
          href={GITHUB_AUTH_PATH}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium text-white transition-colors"
          style={{ backgroundColor: 'var(--rl-accent)' }}
        >
          <GitHubMark />
          <span>Continue with GitHub</span>
        </a>
      </div>
    </section>
  );
}
