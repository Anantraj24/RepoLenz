const OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const REPO_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

export function formatShortSha(sha) {
  if (typeof sha !== 'string' || !sha) {
    return 'unknown';
  }
  return sha.slice(0, 7);
}

export function formatDateTime(isoValue) {
  if (!isoValue) {
    return '—';
  }
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatNumber(value, fallback = '—') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return fallback;
  }
  return new Intl.NumberFormat().format(Number(value));
}

export function validateGitHubUrlInput(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, error: 'Enter a public GitHub repository URL.' };
  }

  const trimmed = rawUrl.trim();
  if (/\s/.test(trimmed)) {
    return { valid: false, error: 'URL must not contain whitespace.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Enter a valid URL like https://github.com/owner/repo.' };
  }

  if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'github.com') {
    return { valid: false, error: 'Only https://github.com/OWNER/REPO URLs are supported.' };
  }

  if (parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash) {
    return {
      valid: false,
      error: 'URL must not include credentials, ports, query strings, or fragments.',
    };
  }

  let pathname = parsed.pathname;
  if (pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length !== 2) {
    return { valid: false, error: 'URL must point directly to https://github.com/OWNER/REPO.' };
  }

  const [owner] = segments;
  let [, repo] = segments;
  if (repo.endsWith('.git')) {
    repo = repo.slice(0, -4);
  }

  if (!OWNER_PATTERN.test(owner) || !REPO_PATTERN.test(repo) || repo === '.' || repo === '..') {
    return { valid: false, error: 'Invalid GitHub repository owner or name.' };
  }

  return {
    valid: true,
    canonicalUrl: `https://github.com/${owner}/${repo}`,
    error: '',
  };
}
