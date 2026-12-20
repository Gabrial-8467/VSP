import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { paymentAdapter } from '../../../infrastructure/payment/payment.adapter.js';
import { UnauthorizedError } from '../../../common/errors/AppError.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();

const webhookPayloadSchema = z.object({
  eventId: z.string().min(1).max(255),
  eventType: z.enum(['payment.succeeded', 'payment.failed']),
  transactionId: z.string().uuid(),
});

const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || 'dev-webhook-secret';

router.post('/webhooks/:provider', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const provider = String(req.params.provider);
    const signature = req.header('x-webhook-signature') ?? '';
    const rawPayload = JSON.stringify(req.body);

    if (!paymentAdapter.verifyWebhookSignature(rawPayload, signature, WEBHOOK_SECRET)) {
      throw new UnauthorizedError('Invalid webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
    }

    const event = webhookPayloadSchema.parse(req.body);

    const existingWebhook = await prisma.paymentWebhook.findUnique({
      where: { provider_eventId: { provider, eventId: event.eventId } },
    });

    if (existingWebhook) {
      sendSuccess(res, { received: true, idempotent: true });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.paymentWebhook.create({
        data: {
          provider,
          eventId: event.eventId,
          eventType: event.eventType,
          payload: req.body as Prisma.InputJsonValue,
          processedAt: new Date(),
        },
      });

      const transaction = await tx.paymentTransaction.findUnique({
        where: { id: event.transactionId },
        include: { subscription: { include: { plan: true } } },
      });

      if (!transaction) {
        return;
      }

      if (event.eventType === 'payment.succeeded') {
        await tx.paymentTransaction.update({
          where: { id: transaction.id },
          data: { status: 'SUCCEEDED' },
        });

        if (transaction.subscription) {
          const now = new Date();
          const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

          await tx.subscription.update({
            where: { id: transaction.subscription.id },
            data: {
              status: 'ACTIVE',
              currentPeriodStart: now,
              currentPeriodEnd: periodEnd,
            },
          });

          await tx.subscriptionEntitlement.create({
            data: {
              userId: transaction.userId,
              subscriptionId: transaction.subscription.id,
              maxStreams: transaction.subscription.plan.maxStreams,
              maxResolution: transaction.subscription.plan.maxResolution,
              validUntil: periodEnd,
              isActive: true,
            },
          });
        }
      } else if (event.eventType === 'payment.failed') {
        await tx.paymentTransaction.update({
          where: { id: transaction.id },
          data: { status: 'FAILED' },
        });
        if (transaction.subscription) {
          await tx.subscription.update({
            where: { id: transaction.subscription.id },
            data: { status: 'PAST_DUE' },
          });
        }
      }
    });

    sendSuccess(res, { received: true });
  } catch (err) {
    next(err);
  }
});

export const paymentRouter = router;
