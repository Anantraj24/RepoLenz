import { Router } from 'express';
import { createGitHubController } from '../controllers/github.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { repositoryQuerySchema } from '../validators/github.schema.js';

export function createGitHubRouter(options = {}) {
  const router = Router();
  const { env, githubService, githubLimiter } = options;

  const controller = createGitHubController({ githubService });
  const limiter =
    githubLimiter ??
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      limit: 60,
      message: 'Too many repository inspection requests. Please try again later.',
      skip: () => env?.NODE_ENV === 'test' && !options.enableRateLimitInTest,
    });

  router.get(
    '/repository',
    requireAuth,
    limiter,
    validate({ query: repositoryQuerySchema, errorCode: 'INVALID_URL' }),
    controller.getRepository,
  );

  return router;
}
