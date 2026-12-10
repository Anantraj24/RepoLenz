import pino from 'pino';

export function createLogger(nodeEnv = process.env.NODE_ENV || 'development') {
  return pino({
    level: nodeEnv === 'test' ? 'silent' : 'info',
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        '*.code',
        '*.state',
        '*.access_token',
        '*.token',
        '*.secret',
        '*.client_secret',
        '*.MONGODB_URI',
        '*.SESSION_SECRET',
        '*.GITHUB_CLIENT_SECRET',
        '*.GITHUB_API_TOKEN',
      ],
      censor: '[REDACTED]',
    },
  });
}
