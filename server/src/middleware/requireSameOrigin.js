import { AppError } from '../utils/AppError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function requireSameOrigin(allowedOrigin) {
  const expectedOrigin = new URL(allowedOrigin).origin;

  return function sameOriginMiddleware(req, _res, next) {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    const rawOrigin = req.get('origin');
    if (!rawOrigin) {
      next(new AppError(403, 'ORIGIN_FORBIDDEN', 'Origin header is required for mutations.'));
      return;
    }

    let requestOrigin;
    try {
      requestOrigin = new URL(rawOrigin).origin;
    } catch {
      next(new AppError(403, 'ORIGIN_FORBIDDEN', 'Invalid request origin.'));
      return;
    }

    if (requestOrigin !== expectedOrigin) {
      next(new AppError(403, 'ORIGIN_FORBIDDEN', 'Request origin is not permitted.'));
      return;
    }

    next();
  };
}
