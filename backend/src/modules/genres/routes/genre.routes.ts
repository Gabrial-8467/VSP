import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { authenticate, requireRoles } from '../../identity/middleware/auth.middleware.js';
import { ConflictError, NotFoundError } from '../../../common/errors/AppError.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();

const createGenreSchema = z.object({
  name: z.string().min(1).max(64).trim(),
  slug: z.string().min(1).max(64).trim().toLowerCase(),
});

const uuidSchema = z.string().uuid('Invalid genre ID format');

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const genres = await prisma.genre.findMany({ orderBy: { name: 'asc' } });
    sendSuccess(res, genres);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  requireRoles('ADMIN', 'CONTENT_MANAGER', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = createGenreSchema.parse(req.body);
      const existing = await prisma.genre.findFirst({
        where: { OR: [{ name: input.name }, { slug: input.slug }] },
      });
      if (existing) {
        throw new ConflictError('Genre already exists', 'GENRE_EXISTS');
      }
      const genre = await prisma.genre.create({ data: input });
      sendSuccess(res, genre, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:genreId',
  authenticate,
  requireRoles('ADMIN', 'CONTENT_MANAGER', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const genreId = uuidSchema.parse(req.params.genreId);
      const existing = await prisma.genre.findUnique({ where: { id: genreId } });
      if (!existing) {
        throw new NotFoundError('Genre not found', 'GENRE_NOT_FOUND');
      }
      await prisma.genre.delete({ where: { id: genreId } });
      sendSuccess(res, { message: 'Genre deleted' });
    } catch (err) {
      next(err);
    }
  }
);

export const genreRouter = router;
