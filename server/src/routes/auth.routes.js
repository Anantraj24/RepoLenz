import { Router } from 'express';
import { createAuthController } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

export function createAuthRouter(options = {}) {
  const router = Router();
  const { env, fetchFn, requireSameOriginMiddleware, authLimiter } = options;

  const controller = createAuthController({ env, fetchFn });
  const limiter =
    authLimiter ??
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      limit: 30,
      message: 'Too many authentication attempts. Please try again later.',
      skip: () => env?.NODE_ENV === 'test' && !options.enableRateLimitInTest,
    });

  router.get('/github', limiter, controller.startGitHubAuth);
  router.get('/github/callback', limiter, controller.handleGitHubCallback);
  router.get('/me', requireAuth, controller.getCurrentUser);

  if (requireSameOriginMiddleware) {
    router.post('/logout', requireSameOriginMiddleware, requireAuth, controller.logout);
  } else {
    router.post('/logout', requireAuth, controller.logout);
  }

  return router;
}
