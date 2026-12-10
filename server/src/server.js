import mongoose from 'mongoose';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createApp } from './app.js';

async function startServer() {
  const env = loadEnv();
  const logger = createLogger(env.NODE_ENV);

  let mongoClient = null;
  if (env.MONGODB_URI) {
    await connectDatabase(env.MONGODB_URI);
    mongoClient = mongoose.connection.getClient();
    logger.info('Connected to MongoDB');
  } else {
    logger.warn('MONGODB_URI is not configured; /api/health will return 503 until connected');
  }

  const app = createApp({ env, logger, mongoClient });

  const server = app.listen(env.PORT, '0.0.0.0', () => {
    logger.info({ port: env.PORT, nodeEnv: env.NODE_ENV }, 'RepoLenz server listening');
  });

  async function shutdown(signal) {
    logger.info({ signal }, 'Shutting down server');
    server.close(async (closeErr) => {
      if (closeErr) {
        logger.error({ errName: closeErr.name }, 'Error closing HTTP server');
        process.exit(1);
      }
      try {
        await disconnectDatabase();
        process.exit(0);
      } catch (dbErr) {
        logger.error({ errName: dbErr.name }, 'Error disconnecting MongoDB');
        process.exit(1);
      }
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  const logger = createLogger();
  logger.error({ errName: err?.name, message: err?.message }, 'Failed to start RepoLenz server');
  process.exit(1);
});
