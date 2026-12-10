import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createAnalysis, deleteAnalysis, getAnalysis, listAnalyses } from '../api/analyses.api.js';
import { inspectGitHubRepository } from '../api/github.api.js';

export function useAnalysesList({ page = 1, limit = 10 } = {}) {
  return useQuery({
    queryKey: ['analyses', 'list', { page, limit }],
    queryFn: () => listAnalyses({ page, limit }),
  });
}

export function useAnalysisReport(id) {
  return useQuery({
    queryKey: ['analyses', 'detail', id],
    queryFn: () => getAnalysis(id),
    enabled: Boolean(id),
  });
}

export function useInspectRepository() {
  return useMutation({
    mutationFn: (url) => inspectGitHubRepository(url),
  });
}

export function useCreateAnalysis() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (repositoryUrl) => createAnalysis(repositoryUrl),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['analyses', 'list'] });
      if (result?.id) {
        queryClient.invalidateQueries({ queryKey: ['analyses', 'detail', result.id] });
      }
    },
  });
}

export function useDeleteAnalysis() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => deleteAnalysis(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['analyses', 'list'] });
      queryClient.removeQueries({ queryKey: ['analyses', 'detail', id] });
    },
  });
}
