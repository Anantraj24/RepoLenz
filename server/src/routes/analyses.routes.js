import { Router } from 'express';
import { createAnalysesController } from '../controllers/analyses.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  analysisIdParamsSchema,
  createAnalysisBodySchema,
  listAnalysesQuerySchema,
} from '../validators/analysis.schema.js';

export function createAnalysesRouter(options = {}) {
  const router = Router();
  const { env, analysisService, requireSameOriginMiddleware, analysesLimiter } = options;

  const controller = createAnalysesController({ analysisService });
  const limiter =
    analysesLimiter ??
    createRateLimiter({
      windowMs: 15 * 60 * 1000,
      limit: 60,
      message: 'Too many analysis requests. Please try again later.',
      skip: () => env?.NODE_ENV === 'test' && !options.enableRateLimitInTest,
    });

  const mutationGuard = requireSameOriginMiddleware
    ? [requireSameOriginMiddleware, requireAuth]
    : [requireAuth];

  router.post(
    '/',
    ...mutationGuard,
    limiter,
    validate({ body: createAnalysisBodySchema, errorCode: 'INVALID_URL' }),
    controller.createAnalysis,
  );

  router.get(
    '/',
    requireAuth,
    limiter,
    validate({ query: listAnalysesQuerySchema }),
    controller.listAnalyses,
  );

  router.get(
    '/:id',
    requireAuth,
    limiter,
    validate({ params: analysisIdParamsSchema, errorCode: 'INVALID_ID' }),
    controller.getAnalysis,
  );

  router.delete(
    '/:id',
    ...mutationGuard,
    limiter,
    validate({ params: analysisIdParamsSchema, errorCode: 'INVALID_ID' }),
    controller.deleteAnalysis,
  );

  return router;
}
