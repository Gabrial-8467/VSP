import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { paymentAdapter } from '../../../infrastructure/payment/payment.adapter.js';
import { authenticate, requireRoles } from '../../identity/middleware/auth.middleware.js';
import { ConflictError, NotFoundError } from '../../../common/errors/AppError.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();
const uuidSchema = z.string().uuid('Invalid ID format');

const createPlanSchema = z.object({
  code: z.string().min(1).max(64).trim().toUpperCase(),
  name: z.string().min(1).max(120).trim(),
  description: z.string().max(1000).optional(),
  priceCents: z.coerce.number().int().min(0),
  currency: z.string().length(3).default('USD'),
  interval: z.enum(['FREE', 'MONTHLY', 'ANNUAL']),
  maxStreams: z.coerce.number().int().min(1).max(10).default(1),
  maxResolution: z.enum(['480p', '720p', '1080p', '2160p']).default('1080p'),
});

const subscribeSchema = z.object({
  planId: z.string().uuid(),
  idempotencyKey: z.string().min(8).max(128).optional(),
});

router.get('/plans', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      include: { features: true },
      orderBy: { priceCents: 'asc' },
    });
    sendSuccess(res, plans);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/plans',
  authenticate,
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = createPlanSchema.parse(req.body);
      const existing = await prisma.subscriptionPlan.findUnique({ where: { code: input.code } });
      if (existing) {
        throw new ConflictError('Plan code already exists', 'PLAN_EXISTS');
      }
      const plan = await prisma.subscriptionPlan.create({ data: input });
      sendSuccess(res, plan, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.post('/subscribe', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = subscribeSchema.parse(req.body);
    const userId = req.user!.sub;

    const plan = await prisma.subscriptionPlan.findFirst({
      where: { id: input.planId, isActive: true },
    });
    if (!plan) {
      throw new NotFoundError('Subscription plan not found', 'PLAN_NOT_FOUND');
    }

    const idempotencyKey = input.idempotencyKey ?? crypto.randomUUID();
    const existingTx = await prisma.paymentTransaction.findUnique({
      where: { idempotencyKey },
    });
    if (existingTx) {
      sendSuccess(res, { transaction: existingTx, idempotent: true }, 200);
      return;
    }

    if (plan.interval === 'FREE' || plan.priceCents === 0) {
      const sub = await prisma.$transaction(async (tx) => {
        const created = await tx.subscription.create({
          data: {
            userId,
            planId: plan.id,
            status: 'ACTIVE',
            currentPeriodStart: new Date(),
          },
        });
        await tx.subscriptionEntitlement.create({
          data: {
            userId,
            subscriptionId: created.id,
            maxStreams: plan.maxStreams,
            maxResolution: plan.maxResolution,
            isActive: true,
          },
        });
        return created;
      });
      sendSuccess(res, { subscription: sub }, 201);
      return;
    }

    const txRecord = await prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.create({
        data: {
          userId,
          planId: plan.id,
          status: 'PENDING',
        },
      });
      return tx.paymentTransaction.create({
        data: {
          userId,
          subscriptionId: sub.id,
          provider: paymentAdapter.providerName,
          idempotencyKey,
          amountCents: plan.priceCents,
          currency: plan.currency,
          status: 'PENDING',
        },
      });
    });

    const checkout = await paymentAdapter.createCheckout({
      transactionId: txRecord.id,
      amountCents: txRecord.amountCents,
      currency: txRecord.currency,
      idempotencyKey,
    });

    await prisma.paymentTransaction.update({
      where: { id: txRecord.id },
      data: { providerRef: checkout.providerRef },
    });

    sendSuccess(
      res,
      {
        subscriptionId: txRecord.subscriptionId,
        transactionId: txRecord.id,
        checkoutUrl: checkout.checkoutUrl,
      },
      201
    );
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const subscription = await prisma.subscription.findFirst({
      where: { userId: req.user!.sub },
      include: { plan: true, entitlements: { where: { isActive: true } } },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, subscription);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:subscriptionId/cancel',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const subscriptionId = uuidSchema.parse(req.params.subscriptionId);
      const sub = await prisma.subscription.findFirst({
        where: { id: subscriptionId, userId: req.user!.sub },
      });
      if (!sub) {
        throw new NotFoundError('Subscription not found', 'SUBSCRIPTION_NOT_FOUND');
      }

      const updated = await prisma.subscription.update({
        where: { id: subscriptionId },
        data: { cancelAtPeriodEnd: true, canceledAt: new Date() },
      });
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

export const subscriptionRouter = router;
