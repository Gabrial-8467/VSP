import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import {
  connectDatabase,
  disconnectDatabase,
  prisma,
} from '../../src/infrastructure/database/prisma.js';
import { connectRedis, disconnectRedis } from '../../src/infrastructure/cache/redis.js';
import { signAccessToken } from '../../src/modules/identity/utils/crypto.js';
import { storageService } from '../../src/infrastructure/storage/s3.js';

const app = createApp();

describe('Phase 4: Video Infrastructure & Edge Cases', () => {
  const adminToken = signAccessToken({
    sub: '00000000-0000-0000-0000-000000000001',
    email: 'admin@ott.local',
    roles: ['ADMIN'],
  });

  const userToken = signAccessToken({
    sub: '00000000-0000-0000-0000-000000000002',
    email: 'user@ott.local',
    roles: ['USER'],
  });

  let videoAssetId = '';
  let uploadSessionId = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();
  });

  afterAll(async () => {
    if (videoAssetId) {
      await prisma.videoAsset.deleteMany({ where: { id: videoAssetId } });
    }
    await Promise.all([disconnectDatabase(), disconnectRedis()]);
  });

  it('Enforces RBAC: regular USER cannot create upload sessions', async () => {
    const res = await request(app)
      .post('/api/v1/videos/upload-sessions')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        fileName: 'movie.mp4',
        mimeType: 'video/mp4',
        expectedSizeBytes: 1024000,
      });
    expect(res.status).toBe(403);
  });

  it('Rejects unsupported MIME type with 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/v1/videos/upload-sessions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fileName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        expectedSizeBytes: 1024,
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('ADMIN can create upload session and receive presigned URL', async () => {
    const res = await request(app)
      .post('/api/v1/videos/upload-sessions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fileName: 'inception.mp4',
        mimeType: 'video/mp4',
        expectedSizeBytes: 10485760,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.videoAssetId).toBeDefined();
    expect(res.body.data.uploadSessionId).toBeDefined();
    expect(res.body.data.uploadUrl).toContain('http');

    videoAssetId = res.body.data.videoAssetId;
    uploadSessionId = res.body.data.uploadSessionId;
  });

  it('Rejects upload completion when object is missing in storage', async () => {
    vi.spyOn(storageService, 'headObject').mockResolvedValueOnce(null);

    const res = await request(app)
      .post(`/api/v1/videos/upload-sessions/${uploadSessionId}/complete`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('UPLOAD_INCOMPLETE');
  });

  it('Completes upload when object exists and handles duplicate completion idempotently', async () => {
    vi.spyOn(storageService, 'headObject').mockResolvedValueOnce({
      contentLength: 10485760,
      contentType: 'video/mp4',
    });

    const res1 = await request(app)
      .post(`/api/v1/videos/upload-sessions/${uploadSessionId}/complete`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res1.status).toBe(200);
    expect(res1.body.data.status).toBe('QUEUED');

    // Duplicate completion must be idempotent
    const res2 = await request(app)
      .post(`/api/v1/videos/upload-sessions/${uploadSessionId}/complete`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res2.status).toBe(200);
    expect(res2.body.data.idempotent).toBe(true);
  });

  it('Rejects retry when video is not in FAILED state', async () => {
    const res = await request(app)
      .post(`/api/v1/videos/${videoAssetId}/retry`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  it('Soft-deletes video asset', async () => {
    const delRes = await request(app)
      .delete(`/api/v1/videos/${videoAssetId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);

    const getRes = await request(app)
      .get(`/api/v1/videos/${videoAssetId}/status`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getRes.status).toBe(404);
  });
});
