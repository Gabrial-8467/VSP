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

describe('Phase 5: Playback Authorization & Watch History', () => {
  const email = `playback-${Date.now()}@example.com`;
  let accessToken = '';
  let userId = '';
  let adultProfileId = '';
  let kidsProfileId = '';
  let contentId = '';
  let videoAssetId = '';
  let sessionId = '';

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
    adultProfileId = profilesRes.body.data[0].id;

    const kidsRes = await request(app)
      .post('/api/v1/profiles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Kids', isKids: true });
    kidsProfileId = kidsRes.body.data.id;

    const content = await prisma.content.create({
      data: {
        type: 'MOVIE',
        title: 'Rated R Thriller',
        slug: `thriller-${Date.now()}`,
        synopsis: 'A mature thriller.',
        releaseYear: 2024,
        maturityRating: 'PG_13',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        movie: { create: { durationSeconds: 3600 } },
      },
    });
    contentId = content.id;

    const asset = await prisma.videoAsset.create({
      data: {
        contentId,
        status: 'READY',
        sourceKey: `uploads/${contentId}/source.mp4`,
        masterPlaylistKey: `hls/${contentId}/master.m3u8`,
      },
    });
    videoAssetId = asset.id;
  });

  afterAll(async () => {
    await prisma.playbackSession.deleteMany({ where: { userId } });
    await prisma.watchHistory.deleteMany({ where: { profileId: adultProfileId } });
    if (videoAssetId) await prisma.videoAsset.deleteMany({ where: { id: videoAssetId } });
    if (contentId) await prisma.content.deleteMany({ where: { id: contentId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await Promise.all([disconnectDatabase(), disconnectRedis()]);
  });

  it('Blocks kids profile from playing R-rated content (403 PARENTAL_RESTRICTION)', async () => {
    const res = await request(app)
      .post('/api/v1/playback/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ profileId: kidsProfileId, contentId });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PARENTAL_RESTRICTION');
  });

  it('Creates playback session, updates progress, and populates continue-watching', async () => {
    const createRes = await request(app)
      .post('/api/v1/playback/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ profileId: adultProfileId, contentId });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.streamUrl).toContain('http');
    sessionId = createRes.body.data.sessionId;

    const progRes = await request(app)
      .patch(`/api/v1/playback/sessions/${sessionId}/progress`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ positionSeconds: 600, durationSeconds: 3600 });

    expect(progRes.status).toBe(200);
    expect(progRes.body.data.completed).toBe(false);

    const cwRes = await request(app)
      .get(`/api/v1/playback/continue-watching?profileId=${adultProfileId}`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(cwRes.status).toBe(200);
    expect(cwRes.body.data.length).toBe(1);
    expect(cwRes.body.data[0].lastPositionSeconds).toBe(600);
  });

  it('Ends playback session and rejects further progress updates', async () => {
    const endRes = await request(app)
      .delete(`/api/v1/playback/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(endRes.status).toBe(200);

    const progRes = await request(app)
      .patch(`/api/v1/playback/sessions/${sessionId}/progress`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ positionSeconds: 700 });
    expect(progRes.status).toBe(400);
    expect(progRes.body.error.code).toBe('SESSION_NOT_ACTIVE');
  });
});
