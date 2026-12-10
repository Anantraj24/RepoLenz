import { AppError } from './AppError.js';

const OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const REPO_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

function hasWhitespaceOrControl(value) {
  if (/\s/.test(value)) {
    return true;
  }
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}

export function parseGitHubRepoUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    throw new AppError(400, 'INVALID_URL', 'Repository URL must be a string.');
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || hasWhitespaceOrControl(trimmed)) {
    throw new AppError(400, 'INVALID_URL', 'Enter a valid public GitHub repository URL.');
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError(400, 'INVALID_URL', 'Enter a valid https://github.com/OWNER/REPO URL.');
  }

  if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'github.com') {
    throw new AppError(400, 'INVALID_URL', 'Only https://github.com repository URLs are allowed.');
  }

  if (parsed.username || parsed.password || parsed.port) {
    throw new AppError(
      400,
      'INVALID_URL',
      'Repository URL must not include credentials or a custom port.',
    );
  }

  if (parsed.search || parsed.hash) {
    throw new AppError(
      400,
      'INVALID_URL',
      'Repository URL must not include query strings or fragments.',
    );
  }

  let pathname = parsed.pathname;
  if (pathname.includes('\\') || pathname.includes('//')) {
    throw new AppError(400, 'INVALID_URL', 'Repository URL path is invalid.');
  }

  if (pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length !== 2) {
    throw new AppError(
      400,
      'INVALID_URL',
      'Repository URL must match https://github.com/OWNER/REPO.',
    );
  }

  const [owner] = segments;
  let [, repo] = segments;

  if (repo.endsWith('.git')) {
    repo = repo.slice(0, -4);
  }

  if (!OWNER_PATTERN.test(owner) || !REPO_PATTERN.test(repo)) {
    throw new AppError(400, 'INVALID_URL', 'Invalid GitHub repository owner or name.');
  }

  if (repo === '.' || repo === '..' || repo.endsWith('.git')) {
    throw new AppError(400, 'INVALID_URL', 'Invalid GitHub repository name.');
  }

  return {
    owner,
    repo,
    fullName: `${owner}/${repo}`,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
  };
}
