import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { createLogger } from './config/logger.js';
import { createSessionMiddleware } from './config/session.js';
import { createApiRouter } from './routes/index.js';
import { createGitHubService } from './services/github.service.js';
import { createAnalysisService } from './services/analysis.service.js';
import { requireSameOrigin } from './middleware/requireSameOrigin.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CLIENT_DIST = path.resolve(__dirname, '../../..', 'client/dist');

function sanitizeRequestUrl(rawUrl) {
  if (!rawUrl || !rawUrl.includes('?')) {
    return rawUrl;
  }
  const [pathname, query] = rawUrl.split('?');
  const params = new URLSearchParams(query);
  for (const sensitiveKey of ['code', 'state', 'token', 'access_token']) {
    if (params.has(sensitiveKey)) {
      params.set(sensitiveKey, '[REDACTED]');
    }
  }
  return `${pathname}?${params.toString()}`;
}

export function createApp(options = {}) {
  const nodeEnv = options.env?.NODE_ENV ?? options.nodeEnv ?? process.env.NODE_ENV ?? 'development';
  const env = options.env ?? {
    NODE_ENV: nodeEnv,
    APP_ORIGIN: options.appOrigin ?? 'http://localhost:5173',
    SESSION_SECRET: options.sessionSecret ?? '',
    MONGODB_URI: options.mongoUrl ?? '',
    GITHUB_CLIENT_ID: options.githubClientId ?? '',
    GITHUB_CLIENT_SECRET: options.githubClientSecret ?? '',
    GITHUB_CALLBACK_URL:
      options.githubCallbackUrl ?? 'http://localhost:5173/api/auth/github/callback',
    GITHUB_API_TOKEN: options.githubApiToken ?? '',
  };

  const logger = options.logger ?? createLogger(nodeEnv);
  const clientDistDir = options.clientDistDir ?? DEFAULT_CLIENT_DIST;
  const serveClient = options.serveClient ?? nodeEnv === 'production';

  const app = express();

  if (nodeEnv === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https://avatars.githubusercontent.com'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
    }),
  );

  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.headers['x-request-id'] || crypto.randomUUID(),
      serializers: {
        req: (req) => ({
          id: req.id,
          method: req.method,
          url: sanitizeRequestUrl(req.url),
        }),
        res: (res) => ({
          statusCode: res.statusCode,
        }),
      },
    }),
  );

  app.use(express.json({ limit: '16kb' }));

  const sessionMiddleware =
    options.sessionMiddleware ??
    createSessionMiddleware({
      nodeEnv,
      sessionSecret: env.SESSION_SECRET,
      mongoUrl: options.mongoUrl ?? env.MONGODB_URI,
      mongoClient: options.mongoClient ?? null,
    });

  const requireSameOriginMiddleware = requireSameOrigin(env.APP_ORIGIN);
  const githubService =
    options.githubService ??
    createGitHubService({
      token: env.GITHUB_API_TOKEN,
      fetchFn: options.githubFetchFn,
    });
  const analysisService =
    options.analysisService ??
    createAnalysisService({
      githubService,
      limits: options.analysisLimits,
    });

  app.use(
    '/api',
    createApiRouter({
      env,
      isDatabaseReady: options.isDatabaseReady,
      sessionMiddleware,
      fetchFn: options.fetchFn,
      githubService,
      analysisService,
      requireSameOriginMiddleware,
      authLimiter: options.authLimiter,
      githubLimiter: options.githubLimiter,
      analysesLimiter: options.analysesLimiter,
      enableRateLimitInTest: options.enableRateLimitInTest,
    }),
  );
  app.use('/api', notFound);

  if (serveClient && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use(errorHandler);

  return app;
}
