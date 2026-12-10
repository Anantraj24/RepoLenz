import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_USER_URL = 'https://api.github.com/user';
const OAUTH_TIMEOUT_MS = 10_000;
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const ALLOWED_AVATAR_HOSTS = new Set(['avatars.githubusercontent.com']);

export function createOAuthChallenge() {
  const state = crypto.randomBytes(32).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

  return {
    state,
    codeVerifier,
    codeChallenge,
    expiresAt: Date.now() + OAUTH_STATE_TTL_MS,
  };
}

export function buildGitHubAuthorizeUrl({ clientId, callbackUrl, state, codeChallenge }) {
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', callbackUrl);
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export function verifyOAuthState(sessionOAuth, returnedState) {
  if (!sessionOAuth || typeof sessionOAuth.state !== 'string') {
    return false;
  }
  if (typeof returnedState !== 'string' || !returnedState) {
    return false;
  }
  if (typeof sessionOAuth.expiresAt !== 'number' || Date.now() > sessionOAuth.expiresAt) {
    return false;
  }

  const expectedBuf = Buffer.from(sessionOAuth.state, 'utf8');
  const actualBuf = Buffer.from(returnedState, 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function sanitizeGitHubAvatarUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return '';
  }

  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' || !ALLOWED_AVATAR_HOSTS.has(parsed.hostname)) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

async function fetchJsonStrict(url, options, fetchFn) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OAUTH_TIMEOUT_MS);

  try {
    const response = await fetchFn(url, {
      ...options,
      redirect: 'manual',
      signal: controller.signal,
    });

    if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
      throw new AppError(502, 'GITHUB_UNAVAILABLE', 'Unexpected redirect from GitHub OAuth.');
    }

    if (!response.ok) {
      throw new AppError(502, 'GITHUB_UNAVAILABLE', 'GitHub OAuth request failed.');
    }

    return await response.json();
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err?.name === 'AbortError') {
      throw new AppError(504, 'OAUTH_TIMEOUT', 'GitHub OAuth request timed out.');
    }
    throw new AppError(502, 'GITHUB_UNAVAILABLE', 'Unable to communicate with GitHub OAuth.');
  } finally {
    clearTimeout(timeout);
  }
}

export async function exchangeCodeForIdentity(options) {
  const {
    code,
    codeVerifier,
    clientId,
    clientSecret,
    callbackUrl,
    fetchFn = globalThis.fetch,
  } = options;

  const tokenData = await fetchJsonStrict(
    GITHUB_TOKEN_URL,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: callbackUrl,
        code_verifier: codeVerifier,
      }),
    },
    fetchFn,
  );

  const accessToken = typeof tokenData?.access_token === 'string' ? tokenData.access_token : '';
  if (!accessToken) {
    throw new AppError(502, 'GITHUB_UNAVAILABLE', 'GitHub did not return an access token.');
  }

  const profile = await fetchJsonStrict(
    GITHUB_USER_URL,
    {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': 'RepoLenz',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    },
    fetchFn,
  );

  const numericId = profile?.id;
  const login = typeof profile?.login === 'string' ? profile.login.trim() : '';
  if ((typeof numericId !== 'number' && typeof numericId !== 'string') || !login) {
    throw new AppError(502, 'GITHUB_UNAVAILABLE', 'Invalid GitHub user profile payload.');
  }

  return {
    githubId: String(numericId),
    githubLogin: login,
    avatarUrl: sanitizeGitHubAvatarUrl(profile?.avatar_url),
  };
}

export async function upsertGitHubUser(identity) {
  return User.findOneAndUpdate(
    { githubId: identity.githubId },
    {
      $set: {
        githubLogin: identity.githubLogin,
        avatarUrl: identity.avatarUrl,
      },
      $setOnInsert: {
        githubId: identity.githubId,
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    },
  );
}
