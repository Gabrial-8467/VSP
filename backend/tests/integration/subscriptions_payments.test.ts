import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import { createApp } from '../../src/app.js';
import {
  connectDatabase,
  disconnectDatabase,
  prisma,
} from '../../src/infrastructure/database/prisma.js';
import { connectRedis, disconnectRedis } from '../../src/infrastructure/cache/redis.js';
import { signAccessToken } from '../../src/modules/identity/utils/crypto.js';

const app = createApp();
const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || 'dev-webhook-secret';

function signWebhook(body: object): string {
  return crypto.createHmac('sha256', WEBHOOK_SECRET).update(JSON.stringify(body)).digest('hex');
}

describe('Phase 6: Subscriptions & Payments', () => {
  const adminToken = signAccessToken({
    sub: '00000000-0000-0000-0000-000000000001',
    email: 'admin@ott.local',
    roles: ['ADMIN'],
  });

  const email = `sub-${Date.now()}@example.com`;
  let userToken = '';
  let userId = '';
  let planId = '';
  let transactionId = '';
  let subscriptionId = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();

    const regRes = await request(app).post('/api/v1/auth/register').send({
      email,
      password: 'Password123!',
    });
    userToken = regRes.body.data.tokens.accessToken;
    userId = regRes.body.data.user.id;
  });

  afterAll(async () => {
    await prisma.paymentWebhook.deleteMany({});
    await prisma.paymentTransaction.deleteMany({ where: { userId } });
    await prisma.subscription.deleteMany({ where: { userId } });
    if (planId) await prisma.subscriptionPlan.deleteMany({ where: { id: planId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await Promise.all([disconnectDatabase(), disconnectRedis()]);
  });

  it('ADMIN creates a monthly subscription plan', async () => {
    const res = await request(app)
      .post('/api/v1/subscriptions/plans')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: `PREMIUM_${Date.now()}`,
        name: 'Premium Monthly',
        priceCents: 1499,
        currency: 'USD',
        interval: 'MONTHLY',
        maxStreams: 4,
        maxResolution: '2160p',
      });

    expect(res.status).toBe(201);
    planId = res.body.data.id;
  });

  it('User initiates subscription checkout', async () => {
    const res = await request(app)
      .post('/api/v1/subscriptions/subscribe')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ planId });

    expect(res.status).toBe(201);
    expect(res.body.data.checkoutUrl).toContain('https://');
    transactionId = res.body.data.transactionId;
    subscriptionId = res.body.data.subscriptionId;
  });

  it('Rejects webhook with invalid signature (401)', async () => {
    const res = await request(app)
      .post('/api/v1/payments/webhooks/stripe_compatible')
      .set('x-webhook-signature', 'invalid-sig')
      .send({
        eventId: `evt_${Date.now()}`,
        eventType: 'payment.succeeded',
        transactionId,
      });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_WEBHOOK_SIGNATURE');
  });

  it('Processes payment.succeeded webhook idempotently and activates subscription', async () => {
    const payload = {
      eventId: `evt_${Date.now()}`,
      eventType: 'payment.succeeded',
      transactionId,
    };
    const sig = signWebhook(payload);

    const res1 = await request(app)
      .post('/api/v1/payments/webhooks/stripe_compatible')
      .set('x-webhook-signature', sig)
      .send(payload);
    expect(res1.status).toBe(200);
    expect(res1.body.data.received).toBe(true);

    // Duplicate webhook must be idempotent
    const res2 = await request(app)
      .post('/api/v1/payments/webhooks/stripe_compatible')
      .set('x-webhook-signature', sig)
      .send(payload);
    expect(res2.status).toBe(200);
    expect(res2.body.data.idempotent).toBe(true);

    // Verify subscription is ACTIVE
    const meRes = await request(app)
      .get('/api/v1/subscriptions/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.status).toBe('ACTIVE');
    expect(meRes.body.data.entitlements.length).toBe(1);
  });

  it('User can cancel subscription at period end', async () => {
    const res = await request(app)
      .post(`/api/v1/subscriptions/${subscriptionId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.cancelAtPeriodEnd).toBe(true);
  });
});
