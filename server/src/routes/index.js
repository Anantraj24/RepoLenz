import { Router } from 'express';
import { isDatabaseReady } from '../config/database.js';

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

  return router;
}
