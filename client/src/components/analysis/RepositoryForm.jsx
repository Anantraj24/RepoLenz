import { useState } from 'react';
import { GitBranch, GitCommitHorizontal, Search, Star, GitFork } from 'lucide-react';
import { Button } from '../common/Button.jsx';
import { Card } from '../common/Card.jsx';
import { Input } from '../common/Input.jsx';
import { ErrorState } from '../common/ErrorState.jsx';
import { LoadingState } from '../common/LoadingState.jsx';
import { formatNumber, formatShortSha, validateGitHubUrlInput } from '../../utils/format.js';

export function RepositoryForm({
  onInspect,
  onSubmitAnalysis,
  inspectResult = null,
  isInspecting = false,
  inspectError = null,
  isSubmitting = false,
  submitError = null,
}) {
  const [urlInput, setUrlInput] = useState('');
  const [validationError, setValidationError] = useState('');

  function validateCurrent() {
    const check = validateGitHubUrlInput(urlInput);
    if (!check.valid) {
      setValidationError(check.error);
      return null;
    }
    setValidationError('');
    return check.canonicalUrl;
  }

  function handlePreview() {
    const canonical = validateCurrent();
    if (canonical && onInspect) {
      onInspect(canonical);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const canonical = validateCurrent();
    if (canonical && onSubmitAnalysis) {
      onSubmitAnalysis(canonical);
    }
  }

  const busy = isInspecting || isSubmitting;

  return (
    <div className="space-y-5">
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            id="repository-url"
            name="repositoryUrl"
            type="url"
            label="Public GitHub repository URL"
            placeholder="https://github.com/owner/repository"
            value={urlInput}
            onChange={(event) => {
              setUrlInput(event.target.value);
              if (validationError) setValidationError('');
            }}
            error={validationError}
            hint="Supported format: https://github.com/OWNER/REPO (public repositories only)."
            disabled={busy}
          />

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy}>
              <Search className="h-4 w-4" />
              <span>{isSubmitting ? 'Analyzing repository...' : 'Analyze repository'}</span>
            </Button>
            <Button type="button" variant="secondary" onClick={handlePreview} disabled={busy}>
              <span>{isInspecting ? 'Checking metadata...' : 'Preview metadata'}</span>
            </Button>
          </div>
        </form>

        <div
          className="mt-4 rounded-md border p-3 text-xs leading-5"
          style={{
            backgroundColor: 'var(--rl-bg-elevated)',
            borderColor: 'var(--rl-border-subtle)',
            color: 'var(--rl-text-secondary)',
          }}
        >
          Scan bounds: JavaScript, JSX, TypeScript, and TSX only; up to 40 eligible files, 100 KiB
          per file, 2 MiB total decoded source, and a 25-second budget. No analyzed repository code
          is ever executed or installed.
        </div>
      </Card>

      {isSubmitting && (
        <LoadingState
          title="Running bounded static analysis..."
          detail="Fetching public repository tree and up to 40 source blobs at the default branch commit. Larger repositories will stop gracefully at configured bounds and report partial coverage."
        />
      )}

      {inspectError && (
        <ErrorState
          title="Could not inspect repository"
          message={inspectError.message}
          retryAfter={inspectError.retryAfter}
        />
      )}

      {submitError && (
        <ErrorState
          title="Analysis failed"
          message={submitError.message}
          retryAfter={submitError.retryAfter}
        />
      )}

      {inspectResult && !isSubmitting && (
        <Card aria-label="Repository metadata preview">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h2 className="truncate text-base font-semibold">{inspectResult.fullName}</h2>
              {inspectResult.description && (
                <p className="text-sm" style={{ color: 'var(--rl-text-secondary)' }}>
                  {inspectResult.description}
                </p>
              )}
            </div>
            {inspectResult.primaryLanguage && (
              <span
                className="rounded border px-2 py-0.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--rl-bg-elevated)',
                  borderColor: 'var(--rl-border-subtle)',
                }}
              >
                {inspectResult.primaryLanguage}
              </span>
            )}
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="flex items-center gap-1.5">
              <GitBranch className="h-3.5 w-3.5" style={{ color: 'var(--rl-text-secondary)' }} />
              <dt className="sr-only">Default branch</dt>
              <dd className="font-mono">{inspectResult.defaultBranch}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <GitCommitHorizontal
                className="h-3.5 w-3.5"
                style={{ color: 'var(--rl-text-secondary)' }}
              />
              <dt className="sr-only">Commit SHA</dt>
              <dd className="font-mono">{formatShortSha(inspectResult.commitSha)}</dd>
            </div>
            <div className="flex items-center gap-1.5 tabular-nums">
              <Star className="h-3.5 w-3.5" style={{ color: 'var(--rl-text-secondary)' }} />
              <dt className="sr-only">Stars</dt>
              <dd>{formatNumber(inspectResult.stars)} stars</dd>
            </div>
            <div className="flex items-center gap-1.5 tabular-nums">
              <GitFork className="h-3.5 w-3.5" style={{ color: 'var(--rl-text-secondary)' }} />
              <dt className="sr-only">Forks</dt>
              <dd>{formatNumber(inspectResult.forks)} forks</dd>
            </div>
          </dl>
        </Card>
      )}
    </div>
  );
}
