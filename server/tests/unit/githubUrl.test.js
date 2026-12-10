import { describe, expect, it } from 'vitest';
import { parseGitHubRepoUrl } from '../../src/utils/githubUrl.js';

describe('parseGitHubRepoUrl', () => {
  it('accepts canonical public GitHub repository URLs and normalizes trailing slash or .git', () => {
    expect(parseGitHubRepoUrl('https://github.com/vercel/next.js')).toEqual({
      owner: 'vercel',
      repo: 'next.js',
      fullName: 'vercel/next.js',
      canonicalUrl: 'https://github.com/vercel/next.js',
    });

    expect(parseGitHubRepoUrl('  https://github.com/Anantraj24/RepoLenz/  ')).toEqual({
      owner: 'Anantraj24',
      repo: 'RepoLenz',
      fullName: 'Anantraj24/RepoLenz',
      canonicalUrl: 'https://github.com/Anantraj24/RepoLenz',
    });

    expect(parseGitHubRepoUrl('https://github.com/Anantraj24/RepoLenz.git')).toEqual({
      owner: 'Anantraj24',
      repo: 'RepoLenz',
      fullName: 'Anantraj24/RepoLenz',
      canonicalUrl: 'https://github.com/Anantraj24/RepoLenz',
    });
  });

  it('rejects SSRF hosts, non-HTTPS protocols, credentials, query params, fragments, and nested paths', () => {
    const invalidInputs = [
      '',
      '   ',
      null,
      'http://github.com/owner/repo',
      'https://api.github.com/repos/owner/repo',
      'https://raw.githubusercontent.com/owner/repo',
      'https://github.com.evil.example/owner/repo',
      'https://127.0.0.1/owner/repo',
      'http://169.254.169.254/latest/meta-data',
      'https://[::1]/owner/repo',
      'https://user:token@github.com/owner/repo',
      'https://github.com:8443/owner/repo',
      'git@github.com:owner/repo.git',
      'ssh://github.com/owner/repo',
      'https://github.com/owner/repo?tab=readme',
      'https://github.com/owner/repo#readme',
      'https://github.com/owner',
      'https://github.com/owner/repo/tree/main',
      'https://github.com/owner/..',
      'https://github.com/-bad/repo',
      'https://github.com/owner/repo.git.git',
    ];

    for (const bad of invalidInputs) {
      expect(() => parseGitHubRepoUrl(bad), `Expected rejection for: ${String(bad)}`).toThrow();
    }
  });
});
