import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { authenticate } from '../../identity/middleware/auth.middleware.js';
import { NotFoundError } from '../../../common/errors/AppError.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();
const uuidSchema = z.string().uuid('Invalid ID format');

const profileQuerySchema = z.object({
  profileId: z.string().uuid(),
});

const watchlistBodySchema = z.object({
  profileId: z.string().uuid(),
  contentId: z.string().uuid(),
});

const ratingBodySchema = z.object({
  profileId: z.string().uuid(),
  contentId: z.string().uuid(),
  score: z.coerce.number().int().min(1).max(5),
  review: z.string().max(2000).optional(),
});

router.get('/watchlist', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { profileId } = profileQuerySchema.parse(req.query);
    const profile = await prisma.profile.findFirst({
      where: { id: profileId, userId: req.user!.sub },
    });
    if (!profile) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    const items = await prisma.watchlist.findMany({
      where: { profileId },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

router.post('/watchlist', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = watchlistBodySchema.parse(req.body);
    const profile = await prisma.profile.findFirst({
      where: { id: input.profileId, userId: req.user!.sub },
    });
    if (!profile) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    const content = await prisma.content.findFirst({
      where: { id: input.contentId, status: 'PUBLISHED', deletedAt: null },
    });
    if (!content) {
      throw new NotFoundError('Content not found', 'CONTENT_NOT_FOUND');
    }

    const item = await prisma.watchlist.upsert({
      where: {
        profileId_contentId: {
          profileId: input.profileId,
          contentId: input.contentId,
        },
      },
      update: {},
      create: {
        profileId: input.profileId,
        contentId: input.contentId,
      },
    });
    sendSuccess(res, item, 201);
  } catch (err) {
    next(err);
  }
});

router.delete(
  '/watchlist/:contentId',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const contentId = uuidSchema.parse(req.params.contentId);
      const { profileId } = profileQuerySchema.parse(req.query);
      const profile = await prisma.profile.findFirst({
        where: { id: profileId, userId: req.user!.sub },
      });
      if (!profile) {
        throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
      }

      await prisma.watchlist.deleteMany({
        where: { profileId, contentId },
      });
      sendSuccess(res, { message: 'Removed from watchlist' });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/ratings', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = ratingBodySchema.parse(req.body);
    const profile = await prisma.profile.findFirst({
      where: { id: input.profileId, userId: req.user!.sub },
    });
    if (!profile) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    const content = await prisma.content.findFirst({
      where: { id: input.contentId, status: 'PUBLISHED', deletedAt: null },
    });
    if (!content) {
      throw new NotFoundError('Content not found', 'CONTENT_NOT_FOUND');
    }

    const rating = await prisma.rating.upsert({
      where: {
        profileId_contentId: {
          profileId: input.profileId,
          contentId: input.contentId,
        },
      },
      update: {
        score: input.score,
        review: input.review ?? null,
      },
      create: {
        profileId: input.profileId,
        contentId: input.contentId,
        score: input.score,
        review: input.review ?? null,
      },
    });
    sendSuccess(res, rating, 201);
  } catch (err) {
    next(err);
  }
});

router.get('/ratings/:contentId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const contentId = uuidSchema.parse(req.params.contentId);
    const [agg, reviews] = await Promise.all([
      prisma.rating.aggregate({
        where: { contentId },
        _avg: { score: true },
        _count: { score: true },
      }),
      prisma.rating.findMany({
        where: { contentId, review: { not: null } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    sendSuccess(res, {
      averageScore: agg._avg.score ?? 0,
      totalRatings: agg._count.score,
      reviews,
    });
  } catch (err) {
    next(err);
  }
});

export const engagementRouter = router;
