import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { authenticate } from '../../identity/middleware/auth.middleware.js';
import { NotFoundError } from '../../../common/errors/AppError.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const devices = await prisma.userDevice.findMany({
      where: { userId: req.user!.sub },
      orderBy: { lastSeenAt: 'desc' },
    });
    sendSuccess(res, devices);
  } catch (err) {
    next(err);
  }
});

router.delete('/:deviceId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deviceId = z.string().uuid('Invalid device ID format').parse(req.params.deviceId);
    const device = await prisma.userDevice.findFirst({
      where: { id: deviceId, userId: req.user!.sub },
    });
    if (!device) {
      throw new NotFoundError('Device not found', 'DEVICE_NOT_FOUND');
    }

    await prisma.$transaction(async (tx) => {
      await tx.userDevice.update({
        where: { id: deviceId },
        data: { isRevoked: true },
      });
      await tx.refreshToken.updateMany({
        where: { deviceId, userId: req.user!.sub, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    sendSuccess(res, { message: 'Device revoked' });
  } catch (err) {
    next(err);
  }
});

export const deviceRouter = router;
