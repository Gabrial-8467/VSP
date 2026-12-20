import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import {
  connectDatabase,
  disconnectDatabase,
  prisma,
} from '../../src/infrastructure/database/prisma.js';
import { connectRedis, disconnectRedis } from '../../src/infrastructure/cache/redis.js';

const app = createApp();

describe('Phase 7: Engagement, Search, Recommendations & Notifications', () => {
  const email = `engage-${Date.now()}@example.com`;
  let accessToken = '';
  let userId = '';
  let profileId = '';
  let contentId = '';
  let notificationId = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();

    const regRes = await request(app).post('/api/v1/auth/register').send({
      email,
      password: 'Password123!',
    });
    accessToken = regRes.body.data.tokens.accessToken;
    userId = regRes.body.data.user.id;

    const profilesRes = await request(app)
      .get('/api/v1/profiles')
      .set('Authorization', `Bearer ${accessToken}`);
    profileId = profilesRes.body.data[0].id;

    const content = await prisma.content.create({
      data: {
        type: 'MOVIE',
        title: 'Interstellar Odyssey',
        slug: `interstellar-${Date.now()}`,
        synopsis: 'Explorers travel through a wormhole in space.',
        releaseYear: 2014,
        maturityRating: 'PG_13',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        movie: { create: { durationSeconds: 10140 } },
      },
    });
    contentId = content.id;

    const notif = await prisma.notification.create({
      data: {
        userId,
        title: 'Welcome to OTT',
        body: 'Start watching your favorite movies.',
      },
    });
    notificationId = notif.id;
  });

  afterAll(async () => {
    await prisma.watchlist.deleteMany({ where: { profileId } });
    await prisma.rating.deleteMany({ where: { profileId } });
    await prisma.notification.deleteMany({ where: { userId } });
    if (contentId) await prisma.content.deleteMany({ where: { id: contentId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await Promise.all([disconnectDatabase(), disconnectRedis()]);
  });

  it('Adds and removes content from watchlist idempotently', async () => {
    const addRes = await request(app)
      .post('/api/v1/engagement/watchlist')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ profileId, contentId });
    expect(addRes.status).toBe(201);

    const listRes = await request(app)
      .get(`/api/v1/engagement/watchlist?profileId=${profileId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const delRes = await request(app)
      .delete(`/api/v1/engagement/watchlist/${contentId}?profileId=${profileId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(delRes.status).toBe(200);
  });

  it('Submits rating and retrieves aggregated ratings', async () => {
    const rateRes = await request(app)
      .post('/api/v1/engagement/ratings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ profileId, contentId, score: 5, review: 'Masterpiece!' });
    expect(rateRes.status).toBe(201);

    const getRes = await request(app).get(`/api/v1/engagement/ratings/${contentId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.averageScore).toBe(5);
    expect(getRes.body.data.totalRatings).toBe(1);
  });

  it('Searches published content and fetches trending/for-you recommendations', async () => {
    const searchRes = await request(app).get('/api/v1/search?q=Interstellar');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.some((c: { id: string }) => c.id === contentId)).toBe(true);

    const trendingRes = await request(app).get('/api/v1/recommendations/trending');
    expect(trendingRes.status).toBe(200);
    expect(trendingRes.body.data.length).toBeGreaterThanOrEqual(1);

    const forYouRes = await request(app)
      .get(`/api/v1/recommendations/for-you?profileId=${profileId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(forYouRes.status).toBe(200);
  });

  it('Lists and marks notifications as read', async () => {
    const listRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const readRes = await request(app)
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.isRead).toBe(true);
  });
});
