import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { authenticate } from '../../identity/middleware/auth.middleware.js';
import { NotFoundError } from '../../../common/errors/AppError.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();
const forYouQuerySchema = z.object({
  profileId: z.string().uuid(),
});

router.get('/trending', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const trending = await prisma.content.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      orderBy: { publishedAt: 'desc' },
      take: 20,
      include: { movie: true, genres: { include: { genre: true } } },
    });
    sendSuccess(res, trending);
  } catch (err) {
    next(err);
  }
});

router.get('/for-you', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { profileId } = forYouQuerySchema.parse(req.query);
    const profile = await prisma.profile.findFirst({
      where: { id: profileId, userId: req.user!.sub },
    });
    if (!profile) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    const history = await prisma.watchHistory.findMany({
      where: { profileId },
      select: { contentId: true },
      take: 20,
    });
    const watchedIds = history.map((h) => h.contentId);

    const recommendations = await prisma.content.findMany({
      where: {
        status: 'PUBLISHED',
        deletedAt: null,
        ...(watchedIds.length > 0 ? { id: { notIn: watchedIds } } : {}),
        ...(profile.isKids ? { maturityRating: { in: ['G', 'PG'] } } : {}),
      },
      orderBy: { publishedAt: 'desc' },
      take: 20,
      include: { movie: true, genres: { include: { genre: true } } },
    });

    sendSuccess(res, recommendations);
  } catch (err) {
    next(err);
  }
});

export const recommendationRouter = router;
