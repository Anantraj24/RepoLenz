import { AppError } from '../utils/AppError.js';

export function validate(schemas = {}) {
  const { query, body, params, errorCode = 'VALIDATION_ERROR' } = schemas;

  return function validationMiddleware(req, _res, next) {
    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        const message = result.error.issues[0]?.message || 'Invalid route parameters.';
        next(new AppError(400, errorCode, message));
        return;
      }
      req.validatedParams = result.data;
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        const message = result.error.issues[0]?.message || 'Invalid query parameters.';
        next(new AppError(400, errorCode, message));
        return;
      }
      req.validatedQuery = result.data;
    }

    if (body) {
      const result = body.safeParse(req.body);
      if (!result.success) {
        const message = result.error.issues[0]?.message || 'Invalid request payload.';
        next(new AppError(400, errorCode, message));
        return;
      }
      req.validatedBody = result.data;
    }

    next();
  };
}
