import { Router } from 'express';
import { isDatabaseReady } from '../config/database.js';
import { createAuthRouter } from './auth.routes.js';
import { createGitHubRouter } from './github.routes.js';
import { createAnalysesRouter } from './analyses.routes.js';

export function createApiRouter(options = {}) {
  const router = Router();
  const checkDbReady = options.isDatabaseReady ?? isDatabaseReady;

  router.get('/health', (req, res) => {
    if (!checkDbReady()) {
      res.status(503).json({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Database connection is not ready.',
          requestId: req.id ?? null,
        },
      });
      return;
    }

    res.status(200).json({
      data: {
        status: 'ok',
      },
    });
  });

  if (options.sessionMiddleware) {
    router.use(options.sessionMiddleware);
  }

  router.use(
    '/auth',
    createAuthRouter({
      env: options.env,
      fetchFn: options.fetchFn,
      requireSameOriginMiddleware: options.requireSameOriginMiddleware,
      authLimiter: options.authLimiter,
      enableRateLimitInTest: options.enableRateLimitInTest,
    }),
  );

  router.use(
    '/github',
    createGitHubRouter({
      env: options.env,
      githubService: options.githubService,
      githubLimiter: options.githubLimiter,
      enableRateLimitInTest: options.enableRateLimitInTest,
    }),
  );

  router.use(
    '/analyses',
    createAnalysesRouter({
      env: options.env,
      analysisService: options.analysisService,
      requireSameOriginMiddleware: options.requireSameOriginMiddleware,
      analysesLimiter: options.analysesLimiter,
      enableRateLimitInTest: options.enableRateLimitInTest,
    }),
  );

  return router;
}
