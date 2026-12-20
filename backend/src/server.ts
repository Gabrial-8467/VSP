import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './infrastructure/logging/logger.js';
import { connectDatabase, disconnectDatabase } from './infrastructure/database/prisma.js';
import { connectRedis, disconnectRedis } from './infrastructure/cache/redis.js';

let server: http.Server | null = null;
let isShuttingDown = false;

async function bootstrap(): Promise<void> {
  await connectDatabase();
  await connectRedis();

  const app = createApp();
  server = app.listen(env.PORT, env.HOST, () => {
    const displayHost = env.HOST === '0.0.0.0' ? 'localhost' : env.HOST;
    const baseUrl = `http://${displayHost}:${env.PORT}`;
    logger.info(
      { host: env.HOST, port: env.PORT, env: env.NODE_ENV, url: baseUrl },
      `OTT Backend API server listening at ${baseUrl}`
    );
    if (env.NODE_ENV !== 'test') {
      console.log(`\n  Backend URL:  ${baseUrl}`);
      console.log(`  API v1 URL:   ${baseUrl}${env.API_PREFIX}`);
      console.log(`  Health URL:   ${baseUrl}/health/ready`);
      console.log(`  OpenAPI Docs: ${baseUrl}${env.API_PREFIX}/docs.json\n`);
    }
  });

  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
}

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  logger.info({ signal }, 'Graceful shutdown initiated');

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 15000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => (err ? reject(err) : resolve()));
      });
      logger.info('HTTP server closed');
    }

    await Promise.all([disconnectDatabase(), disconnectRedis()]);
    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Error during graceful shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'Unhandled Promise Rejection');
});

process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught Exception');
  void shutdown('uncaughtException');
});

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Failed to bootstrap application');
  process.exit(1);
});
