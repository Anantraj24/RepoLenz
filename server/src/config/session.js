import session from 'express-session';
import { MongoStore } from 'connect-mongo';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

export function createSessionMiddleware(options = {}) {
  const {
    nodeEnv = process.env.NODE_ENV || 'development',
    sessionSecret = '',
    mongoUrl = '',
    mongoClient = null,
  } = options;

  const isProd = nodeEnv === 'production';

  if (isProd && (!sessionSecret || sessionSecret.length < 32)) {
    throw new Error('SESSION_SECRET (>= 32 characters) is required in production.');
  }

  if (isProd && !mongoClient && !mongoUrl) {
    throw new Error('Mongo-backed session store is required in production.');
  }

  const secret =
    sessionSecret && sessionSecret.length >= 32
      ? sessionSecret
      : 'dev-only-repolenz-placeholder-secret-not-for-prod';

  let store;
  if (mongoClient) {
    store = MongoStore.create({
      client: mongoClient,
      collectionName: 'sessions',
      ttl: SEVEN_DAYS_SECONDS,
      autoRemove: 'native',
    });
  } else if (mongoUrl) {
    store = MongoStore.create({
      mongoUrl,
      collectionName: 'sessions',
      ttl: SEVEN_DAYS_SECONDS,
      autoRemove: 'native',
    });
  }

  return session({
    name: 'repolens.sid',
    secret,
    store,
    resave: false,
    saveUninitialized: false,
    proxy: isProd,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
      maxAge: SEVEN_DAYS_MS,
    },
  });
}
