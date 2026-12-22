import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { env } from '../../../config/env.js';
import { prisma } from '../../../infrastructure/database/prisma.js';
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
      if (env.NODE_ENV === 'development') {
        result.uploadUrl = `${req.protocol}://${req.get('host')}${env.API_PREFIX}/videos/local-upload/${result.videoAssetId}`;
      }
      sendSuccess(res, result, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/local-upload/:videoAssetId',
  express.raw({ type: 'video/*', limit: '500mb' }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const videoAssetId = uuidSchema.parse(req.params.videoAssetId);
      const uploadsDir = path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        '../../../../uploads/videos'
      );
      await fs.mkdir(uploadsDir, { recursive: true });
      const fileName = `${videoAssetId}.mp4`;
      await fs.writeFile(path.join(uploadsDir, fileName), req.body as Buffer);

      const rawHost = req.get('host') ?? 'localhost:3000';
      const lanIp = Object.values(os.networkInterfaces())
        .flat()
        .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
      const host =
        lanIp && rawHost.startsWith('localhost')
          ? rawHost.replace('localhost', lanIp)
          : rawHost;
      const videoUrl = `${req.protocol}://${host}/uploads/videos/${fileName}`;
      await prisma.videoAsset.update({
        where: { id: videoAssetId },
        data: { status: 'READY', masterPlaylistKey: videoUrl },
      });
      res.status(200).json({ success: true });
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
