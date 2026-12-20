import { Router, Request, Response } from 'express';
import { checkDatabaseHealth } from '../../../infrastructure/database/prisma.js';
import { checkRedisHealth } from '../../../infrastructure/cache/redis.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();

router.get('/health', (_req: Request, res: Response) => {
  sendSuccess(res, {
    status: 'ok',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.get('/health/live', (_req: Request, res: Response) => {
  sendSuccess(res, {
    status: 'live',
    timestamp: new Date().toISOString(),
  });
});

router.get('/health/ready', async (_req: Request, res: Response) => {
  const [db, cache] = await Promise.all([checkDatabaseHealth(), checkRedisHealth()]);
  const isReady = db.status === 'up' && cache.status === 'up';

  const payload = {
    status: isReady ? 'ready' : 'degraded',
    checks: {
      database: db,
      redis: cache,
    },
    timestamp: new Date().toISOString(),
  };

  if (!isReady) {
    res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'One or more dependencies are unavailable',
        details: [],
      },
      data: payload,
    });
    return;
  }

  sendSuccess(res, payload);
});

export const healthRouter = router;
