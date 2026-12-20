import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();

const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  type: z.enum(['MOVIE', 'SERIES']).optional(),
  genre: z.string().trim().optional(),
  year: z.coerce.number().int().min(1888).max(2100).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = searchQuerySchema.parse(req.query);
    const where: Prisma.ContentWhereInput = {
      status: 'PUBLISHED',
      deletedAt: null,
      ...(query.type ? { type: query.type } : {}),
      ...(query.year ? { releaseYear: query.year } : {}),
      ...(query.genre
        ? { genres: { some: { genre: { slug: query.genre } } } }
        : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { synopsis: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      prisma.content.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { publishedAt: 'desc' },
        include: { movie: true, genres: { include: { genre: true } } },
      }),
      prisma.content.count({ where }),
    ]);

    sendSuccess(res, items, 200, { total, page: query.page, limit: query.limit });
  } catch (err) {
    next(err);
  }
});

export const searchRouter = router;
