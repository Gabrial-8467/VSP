import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { VideoService } from '../services/video.service.js';
import { createUploadSessionSchema } from '../schemas/video.schemas.js';
import { authenticate, requireRoles } from '../../identity/middleware/auth.middleware.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();
const videoService = new VideoService();
const uuidSchema = z.string().uuid('Invalid ID format');

const adminGuard = [authenticate, requireRoles('ADMIN', 'CONTENT_MANAGER', 'SUPER_ADMIN')];

router.post(
  '/upload-sessions',
  ...adminGuard,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = createUploadSessionSchema.parse(req.body);
      const result = await videoService.createUploadSession(req.user!.sub, input);
      sendSuccess(res, result, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/upload-sessions/:sessionId/complete',
  ...adminGuard,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sessionId = uuidSchema.parse(req.params.sessionId);
      const result = await videoService.completeUploadSession(sessionId);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:videoAssetId/status',
  ...adminGuard,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const videoAssetId = uuidSchema.parse(req.params.videoAssetId);
      const result = await videoService.getStatus(videoAssetId);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:videoAssetId/retry',
  ...adminGuard,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const videoAssetId = uuidSchema.parse(req.params.videoAssetId);
      const result = await videoService.retryProcessing(videoAssetId);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:videoAssetId',
  ...adminGuard,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const videoAssetId = uuidSchema.parse(req.params.videoAssetId);
      await videoService.deleteAsset(videoAssetId);
      sendSuccess(res, { message: 'Video asset deleted' });
    } catch (err) {
      next(err);
    }
  }
);

export const videoRouter = router;
