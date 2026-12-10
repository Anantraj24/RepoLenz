import { useNavigate } from 'react-router-dom';
import { RepositoryForm } from '../components/analysis/RepositoryForm.jsx';
import { useCreateAnalysis, useInspectRepository } from '../hooks/useAnalyses.js';

export function NewAnalysisPage() {
  const navigate = useNavigate();
  const inspectMutation = useInspectRepository();
  const createMutation = useCreateAnalysis();

  function handleInspect(canonicalUrl) {
    inspectMutation.mutate(canonicalUrl);
  }

  function handleSubmit(canonicalUrl) {
    createMutation.mutate(canonicalUrl, {
      onSuccess: (result) => {
        if (result?.id) {
          navigate(`/analyses/${result.id}`);
        }
      },
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">New repository analysis</h1>
        <p className="mt-1 text-sm" style={{ color: 'var(--rl-text-secondary)' }}>
          Validate a public GitHub repository and run a bounded static scan on its default branch
          commit.
        </p>
      </div>

      <RepositoryForm
        onInspect={handleInspect}
        onSubmitAnalysis={handleSubmit}
        inspectResult={inspectMutation.data ?? null}
        isInspecting={inspectMutation.isPending}
        inspectError={inspectMutation.error ?? null}
        isSubmitting={createMutation.isPending}
        submitError={createMutation.error ?? null}
      />
    </div>
  );
}
