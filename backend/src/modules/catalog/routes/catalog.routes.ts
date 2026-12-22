import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { CatalogController } from '../controllers/catalog.controller.js';
import { authenticate, requireRoles } from '../../identity/middleware/auth.middleware.js';

const router = Router();
const controller = new CatalogController();

const adminGuard = [authenticate, requireRoles('ADMIN', 'CONTENT_MANAGER', 'SUPER_ADMIN')];

// Public / user-facing catalog routes
router.get('/', controller.list);
router.get(
  '/admin',
  ...adminGuard,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await prisma.content.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ success: true, data: items });
    } catch (err) {
      next(err);
    }
  }
);
router.get('/:contentId', controller.getOne);

// Admin CMS routes
const uploadImageSchema = z.object({
  fileName: z.string().min(1),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  dataBase64: z.string().min(1),
});

router.post(
  '/upload-image',
  ...adminGuard,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { contentType, dataBase64 } = uploadImageSchema.parse(req.body);
      const ext =
        contentType === 'image/png'
          ? 'png'
          : contentType === 'image/webp'
            ? 'webp'
            : 'jpg';
      const buffer = Buffer.from(dataBase64, 'base64');
      if (buffer.length > 5 * 1024 * 1024) {
        res.status(400).json({
          success: false,
          error: { message: 'Image must be 5MB or smaller' },
        });
        return;
      }

      const uploadsDir = path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        '../../../../uploads/images'
      );
      await fs.mkdir(uploadsDir, { recursive: true });
      const fileName = `${crypto.randomUUID()}.${ext}`;
      await fs.writeFile(path.join(uploadsDir, fileName), buffer);

      const rawHost = req.get('host') ?? 'localhost:3000';
      const lanIp = Object.values(os.networkInterfaces())
        .flat()
        .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
      const host =
        lanIp && rawHost.startsWith('localhost')
          ? rawHost.replace('localhost', lanIp)
          : rawHost;
      const url = `${req.protocol}://${host}/uploads/images/${fileName}`;
      res.status(201).json({ success: true, data: { url } });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/movies', ...adminGuard, controller.createMovie);
router.post('/series', ...adminGuard, controller.createSeries);
router.patch('/:contentId', ...adminGuard, controller.update);
router.post('/:contentId/publish', ...adminGuard, controller.publish);
router.post('/:contentId/unpublish', ...adminGuard, controller.unpublish);
router.delete('/:contentId', ...adminGuard, controller.archive);
router.post('/series/:seriesId/seasons', ...adminGuard, controller.addSeason);
router.post('/seasons/:seasonId/episodes', ...adminGuard, controller.addEpisode);

export const catalogRouter = router;
