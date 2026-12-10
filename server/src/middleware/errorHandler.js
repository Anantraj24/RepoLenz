import { AppError } from '../utils/AppError.js';

export function errorHandler(err, req, res, _next) {
  const requestId = req.id ?? null;

  if (err instanceof AppError) {
    if (err.retryAfter !== undefined) {
      res.set('Retry-After', String(err.retryAfter));
    }
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        requestId,
      },
    });
    return;
  }

  if (err?.type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body exceeds the maximum allowed size.',
        requestId,
      },
    });
    return;
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains invalid JSON.',
        requestId,
      },
    });
    return;
  }

  req.log?.error({ errName: err?.name, errCode: err?.code, requestId }, 'Unhandled server error');

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
      requestId,
    },
  });
}
