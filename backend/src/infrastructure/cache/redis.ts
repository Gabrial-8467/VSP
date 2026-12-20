import { Redis } from 'ioredis';
import { env } from '../../config/env.js';
import { logger } from '../logging/logger.js';

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: true,
  retryStrategy: (times: number) => {
    if (times > 10) {
      logger.error('Redis max reconnection attempts reached');
      return null;
    }
    return Math.min(times * 200, 3000);
  },
});

redis.on('connect', () => {
  logger.info('Redis connecting');
});

redis.on('ready', () => {
  logger.info('Redis ready');
});

redis.on('error', (err: Error) => {
  logger.error({ err }, 'Redis error');
});

redis.on('close', () => {
  logger.info('Redis connection closed');
});

export async function connectRedis(): Promise<void> {
  if (redis.status === 'wait') {
    await redis.connect();
  }
  await redis.ping();
}

export async function disconnectRedis(): Promise<void> {
  if (redis.status !== 'end') {
    await redis.quit();
  }
}

export async function checkRedisHealth(): Promise<{ status: 'up' | 'down'; latencyMs: number }> {
  const start = Date.now();
  try {
    const pong = await redis.ping();
    return {
      status: pong === 'PONG' ? 'up' : 'down',
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    logger.error({ err }, 'Redis health check failed');
    return { status: 'down', latencyMs: Date.now() - start };
  }
}
