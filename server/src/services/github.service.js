import { Octokit } from '@octokit/rest';
import { ANALYSIS_LIMITS } from '../analysis/limits.js';
import { AppError } from '../utils/AppError.js';
import { createBoundedFetch } from '../utils/boundedFetch.js';

const SILENT_OCTOKIT_LOG = {
  debug() {},
  info() {},
  warn() {},
  error() {},
};

const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;
const UTF8_DECODER = new TextDecoder('utf-8', { fatal: true });

function parseRetryAfterSeconds(headers = {}) {
  const retryAfter = headers['retry-after'];
  if (retryAfter !== undefined) {
    const parsed = Number(retryAfter);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.ceil(parsed);
    }
  }

  const resetEpoch = headers['x-ratelimit-reset'];
  if (resetEpoch !== undefined) {
    const resetMs = Number(resetEpoch) * 1000;
    if (Number.isFinite(resetMs)) {
      return Math.max(1, Math.ceil((resetMs - Date.now()) / 1000));
    }
  }

  return 60;
}

export function mapGitHubError(err) {
  if (err instanceof AppError) {
    return err;
  }
  if (err?.cause instanceof AppError) {
    return err.cause;
  }

  const status = err?.status ?? err?.response?.status;
  const headers = err?.response?.headers ?? {};

  if (status === 429 || (status === 403 && headers['x-ratelimit-remaining'] === '0')) {
    return new AppError(429, 'RATE_LIMITED', 'GitHub API rate limit exceeded. Try again later.', {
      retryAfter: parseRetryAfterSeconds(headers),
    });
  }

  if (status === 404 || status === 403) {
    return new AppError(
      404,
      'REPOSITORY_NOT_FOUND',
      'Public GitHub repository was not found or is not accessible.',
    );
  }

  if (status === 409) {
    return new AppError(
      422,
      'UNSUPPORTED_REPOSITORY',
      'Repository is empty and has no commits to analyze.',
    );
  }

  if (status === 422) {
    return new AppError(
      422,
      'UNSUPPORTED_REPOSITORY',
      'Repository structure or reference cannot be analyzed.',
    );
  }

  if (err?.name === 'AbortError' || err?.cause?.name === 'AbortError') {
    return new AppError(504, 'SCAN_TIMEOUT', 'GitHub API request timed out.');
  }

  return new AppError(502, 'GITHUB_UNAVAILABLE', 'GitHub API request failed.');
}

export function decodeBase64Blob(rawContent, expectedEncoding, maxBytes) {
  if (expectedEncoding !== 'base64' || typeof rawContent !== 'string') {
    throw new AppError(422, 'MALFORMED_BLOB', 'Unsupported GitHub blob encoding.');
  }

  const compact = rawContent.replace(/\s+/g, '');
  if (!compact) {
    return { text: '', byteLength: 0 };
  }

  if (compact.length % 4 !== 0 || !BASE64_PATTERN.test(compact)) {
    throw new AppError(422, 'MALFORMED_BLOB', 'GitHub blob content is not valid base64.');
  }

  const padding = compact.endsWith('==') ? 2 : compact.endsWith('=') ? 1 : 0;
  const estimatedBytes = (compact.length * 3) / 4 - padding;
  if (estimatedBytes > maxBytes) {
    throw new AppError(422, 'BLOB_TOO_LARGE', 'Decoded file exceeds the per-file byte limit.');
  }

  const buffer = Buffer.from(compact, 'base64');
  if (buffer.byteLength > maxBytes) {
    throw new AppError(422, 'BLOB_TOO_LARGE', 'Decoded file exceeds the per-file byte limit.');
  }

  if (buffer.includes(0)) {
    throw new AppError(422, 'BINARY_BLOB', 'Binary file content is not supported for analysis.');
  }

  try {
    const text = UTF8_DECODER.decode(buffer);
    return { text, byteLength: buffer.byteLength };
  } catch {
    throw new AppError(422, 'MALFORMED_BLOB', 'File is not valid UTF-8 text.');
  }
}

export function createGitHubService(options = {}) {
  const {
    token = '',
    fetchFn = globalThis.fetch,
    timeoutMs = ANALYSIS_LIMITS.PER_REQUEST_TIMEOUT_MS,
    maxTreeResponseBytes = ANALYSIS_LIMITS.MAX_TREE_RESPONSE_BYTES,
    maxBlobResponseBytes = ANALYSIS_LIMITS.MAX_BLOB_RESPONSE_BYTES,
  } = options;

  const treeOctokit = new Octokit({
    auth: token || undefined,
    userAgent: 'RepoLenz',
    log: SILENT_OCTOKIT_LOG,
    request: {
      fetch: createBoundedFetch({
        fetchFn,
        maxBytes: maxTreeResponseBytes,
        timeoutMs,
      }),
    },
  });

  const blobOctokit = new Octokit({
    auth: token || undefined,
    userAgent: 'RepoLenz',
    log: SILENT_OCTOKIT_LOG,
    request: {
      fetch: createBoundedFetch({
        fetchFn,
        maxBytes: maxBlobResponseBytes,
        timeoutMs,
      }),
    },
  });

  async function getRepositoryMetadata({ owner, repo, canonicalUrl, signal }) {
    try {
      const response = await treeOctokit.rest.repos.get({
        owner,
        repo,
        request: { signal },
      });
      const data = response.data;

      if (!data || data.private) {
        throw new AppError(
          404,
          'REPOSITORY_NOT_FOUND',
          'Only public GitHub repositories are supported.',
        );
      }

      if (!data.default_branch || data.size === 0) {
        throw new AppError(
          422,
          'UNSUPPORTED_REPOSITORY',
          'Repository is empty and has no default branch.',
        );
      }

      return {
        githubId: String(data.id),
        owner: data.owner?.login || owner,
        name: data.name || repo,
        fullName: data.full_name || `${owner}/${repo}`,
        url: canonicalUrl || `https://github.com/${owner}/${repo}`,
        defaultBranch: data.default_branch,
        description: typeof data.description === 'string' ? data.description : '',
        stars: Number(data.stargazers_count || 0),
        forks: Number(data.forks_count || 0),
        primaryLanguage: typeof data.language === 'string' ? data.language : null,
      };
    } catch (err) {
      throw mapGitHubError(err);
    }
  }

  async function getBranchHeadCommit({ owner, repo, branch, signal }) {
    try {
      const commitRes = await treeOctokit.rest.repos.getCommit({
        owner,
        repo,
        ref: branch,
        request: { signal },
      });

      const commitSha = commitRes.data?.sha;
      const treeSha = commitRes.data?.commit?.tree?.sha;

      if (!commitSha || !treeSha) {
        throw new AppError(
          422,
          'UNSUPPORTED_REPOSITORY',
          'Unable to resolve commit tree for default branch.',
        );
      }

      return { commitSha, treeSha };
    } catch (err) {
      throw mapGitHubError(err);
    }
  }

  async function getRecursiveTree({ owner, repo, treeSha, signal }) {
    try {
      const treeRes = await treeOctokit.rest.git.getTree({
        owner,
        repo,
        tree_sha: treeSha,
        recursive: '1',
        request: { signal },
      });

      return {
        truncated: Boolean(treeRes.data?.truncated),
        entries: Array.isArray(treeRes.data?.tree) ? treeRes.data.tree : [],
      };
    } catch (err) {
      throw mapGitHubError(err);
    }
  }

  async function getBlobText({
    owner,
    repo,
    sha,
    maxBytes = ANALYSIS_LIMITS.MAX_FILE_BYTES,
    signal,
  }) {
    try {
      const blobRes = await blobOctokit.rest.git.getBlob({
        owner,
        repo,
        file_sha: sha,
        request: { signal },
      });

      return decodeBase64Blob(blobRes.data?.content, blobRes.data?.encoding, maxBytes);
    } catch (err) {
      throw mapGitHubError(err);
    }
  }

  return {
    getRepositoryMetadata,
    getBranchHeadCommit,
    getRecursiveTree,
    getBlobText,
  };
}
