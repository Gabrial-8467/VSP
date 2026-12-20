import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { authenticate, requireRoles } from '../../identity/middleware/auth.middleware.js';
import { ConflictError, NotFoundError } from '../../../common/errors/AppError.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();

const createPersonSchema = z.object({
  name: z.string().min(1).max(120).trim(),
  slug: z.string().min(1).max(120).trim().toLowerCase(),
  bio: z.string().max(2000).optional(),
  photoUrl: z.string().url().max(512).optional(),
});

const uuidSchema = z.string().uuid('Invalid person ID format');

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const people = await prisma.person.findMany({ orderBy: { name: 'asc' }, take: 100 });
    sendSuccess(res, people);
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
      const input = createPersonSchema.parse(req.body);
      const existing = await prisma.person.findUnique({ where: { slug: input.slug } });
      if (existing) {
        throw new ConflictError('Person with this slug already exists', 'PERSON_EXISTS');
      }
      const person = await prisma.person.create({
        data: {
          name: input.name,
          slug: input.slug,
          bio: input.bio ?? null,
          photoUrl: input.photoUrl ?? null,
        },
      });
      sendSuccess(res, person, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:personId',
  authenticate,
  requireRoles('ADMIN', 'CONTENT_MANAGER', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const personId = uuidSchema.parse(req.params.personId);
      const existing = await prisma.person.findUnique({ where: { id: personId } });
      if (!existing) {
        throw new NotFoundError('Person not found', 'PERSON_NOT_FOUND');
      }
      await prisma.person.delete({ where: { id: personId } });
      sendSuccess(res, { message: 'Person deleted' });
    } catch (err) {
      next(err);
    }
  }
);

export const personRouter = router;
