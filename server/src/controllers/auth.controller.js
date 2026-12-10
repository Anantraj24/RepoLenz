import { AppError } from '../utils/AppError.js';
import {
  buildGitHubAuthorizeUrl,
  createOAuthChallenge,
  exchangeCodeForIdentity,
  upsertGitHubUser,
  verifyOAuthState,
} from '../services/auth.service.js';

function saveSession(session) {
  return new Promise((resolve, reject) => {
    session.save((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function destroySession(session) {
  return new Promise((resolve, reject) => {
    session.destroy((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function assertOAuthConfigured(env) {
  if (!env?.GITHUB_CLIENT_ID || !env?.GITHUB_CLIENT_SECRET || !env?.SESSION_SECRET) {
    throw new AppError(
      503,
      'OAUTH_NOT_CONFIGURED',
      'GitHub OAuth credentials or session secret are not configured.',
    );
  }
  if (env.SESSION_SECRET.length < 32) {
    throw new AppError(
      503,
      'OAUTH_NOT_CONFIGURED',
      'SESSION_SECRET must be at least 32 characters.',
    );
  }
}

export function createAuthController(options = {}) {
  const { env, fetchFn } = options;
  const isProd = env?.NODE_ENV === 'production';

  async function startGitHubAuth(req, res, next) {
    try {
      assertOAuthConfigured(env);

      const challenge = createOAuthChallenge();
      req.session.oauth = {
        state: challenge.state,
        codeVerifier: challenge.codeVerifier,
        expiresAt: challenge.expiresAt,
      };
      await saveSession(req.session);

      const authorizeUrl = buildGitHubAuthorizeUrl({
        clientId: env.GITHUB_CLIENT_ID,
        callbackUrl: env.GITHUB_CALLBACK_URL,
        state: challenge.state,
        codeChallenge: challenge.codeChallenge,
      });

      res.redirect(302, authorizeUrl);
    } catch (err) {
      next(err);
    }
  }

  async function handleGitHubCallback(req, res, next) {
    try {
      assertOAuthConfigured(env);

      const sessionOAuth = req.session?.oauth;
      if (req.session) {
        delete req.session.oauth;
      }

      const code = typeof req.query?.code === 'string' ? req.query.code : '';
      const returnedState = typeof req.query?.state === 'string' ? req.query.state : '';
      const oauthError = typeof req.query?.error === 'string' ? req.query.error : '';

      if (oauthError || !code || !verifyOAuthState(sessionOAuth, returnedState)) {
        if (sessionOAuth && req.session) {
          await saveSession(req.session);
        }
        res.redirect(302, '/login?error=invalid_state');
        return;
      }

      const identity = await exchangeCodeForIdentity({
        code,
        codeVerifier: sessionOAuth.codeVerifier,
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
        callbackUrl: env.GITHUB_CALLBACK_URL,
        fetchFn,
      });

      const user = await upsertGitHubUser(identity);

      await regenerateSession(req);
      req.session.userId = String(user._id);
      await saveSession(req.session);

      res.redirect(302, '/dashboard');
    } catch (err) {
      if (err instanceof AppError && err.code === 'OAUTH_NOT_CONFIGURED') {
        next(err);
        return;
      }
      req.log?.warn({ errCode: err?.code, requestId: req.id }, 'GitHub OAuth callback failed');
      res.redirect(302, '/login?error=oauth_failed');
    }
  }

  function getCurrentUser(req, res) {
    res.status(200).json({
      data: {
        id: req.user.id,
        githubLogin: req.user.githubLogin,
        avatarUrl: req.user.avatarUrl,
      },
    });
  }

  async function logout(req, res, next) {
    try {
      await destroySession(req.session);
      res.clearCookie('repolens.sid', {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProd,
        path: '/',
      });
      res.status(200).json({
        data: { ok: true },
      });
    } catch (err) {
      next(err);
    }
  }

  return {
    startGitHubAuth,
    handleGitHubCallback,
    getCurrentUser,
    logout,
  };
}
