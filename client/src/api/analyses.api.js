import { httpDelete, httpGet, httpPost } from './http.js';

export function createAnalysis(repositoryUrl) {
  return httpPost('/analyses', { repositoryUrl });
}

export function listAnalyses({ page = 1, limit = 10 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return httpGet(`/analyses?${params.toString()}`);
}

export function getAnalysis(id) {
  return httpGet(`/analyses/${encodeURIComponent(id)}`);
}

export function deleteAnalysis(id) {
  return httpDelete(`/analyses/${encodeURIComponent(id)}`);
}
