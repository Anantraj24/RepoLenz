import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

export function createRateLimiter(options = {}) {
  const {
    windowMs = 15 * 60 * 1000,
    limit = 60,
    message = 'Too many requests. Please try again later.',
    skip,
  } = options;

  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    handler: (req, _res, next) => {
      const resetTime = req.rateLimit?.resetTime;
      const retryAfter = resetTime
        ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
        : Math.ceil(windowMs / 1000);
      next(new AppError(429, 'RATE_LIMITED', message, { retryAfter }));
    },
  });
}
