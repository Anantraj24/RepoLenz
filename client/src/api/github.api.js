import { httpGet } from './http.js';

export function inspectGitHubRepository(url) {
  const params = new URLSearchParams({ url });
  return httpGet(`/github/repository?${params.toString()}`);
}
