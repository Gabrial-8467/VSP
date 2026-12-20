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

describe('Phase 2: Identity, Profiles & Devices', () => {
  const testEmail = `test-${Date.now()}@example.com`;
  const testPassword = 'StrongPassword123!';
  let accessToken = '';
  let refreshToken = '';
  let verificationToken = '';
  let profileId = '';
  let deviceId = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: testEmail } });
    await Promise.all([disconnectDatabase(), disconnectRedis()]);
  });

  it('POST /api/v1/auth/register creates user, default profile, and returns tokens', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: testEmail,
        password: testPassword,
        device: {
          deviceKey: 'flutter-test-device-1',
          deviceName: 'Pixel 8',
          platform: 'ANDROID',
        },
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(testEmail);
    expect(res.body.data.tokens.accessToken).toBeDefined();
    expect(res.body.data.tokens.refreshToken).toBeDefined();

    accessToken = res.body.data.tokens.accessToken;
    refreshToken = res.body.data.tokens.refreshToken;
    verificationToken = res.body.data.verificationToken;
  });

  it('POST /api/v1/auth/register rejects duplicate email with 409', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: testEmail,
      password: testPassword,
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('POST /api/v1/auth/verify-email verifies user email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verificationToken });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('POST /api/v1/auth/login rejects invalid password with 401', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: testEmail,
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('POST /api/v1/auth/login succeeds with valid credentials', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: testEmail,
      password: testPassword,
    });

    expect(res.status).toBe(200);
    expect(res.body.data.tokens.accessToken).toBeDefined();
    accessToken = res.body.data.tokens.accessToken;
    refreshToken = res.body.data.tokens.refreshToken;
  });

  it('POST /api/v1/auth/refresh rotates token and detects reuse', async () => {
    const oldToken = refreshToken;
    const res1 = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: oldToken });

    expect(res1.status).toBe(200);
    expect(res1.body.data.refreshToken).not.toBe(oldToken);
    refreshToken = res1.body.data.refreshToken;
    accessToken = res1.body.data.accessToken;

    // Reusing oldToken must fail and revoke the family
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: oldToken });
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('TOKEN_REUSE_DETECTED');

    // The newly issued token in the same family must also be revoked now
    const afterReuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });
    expect(afterReuseRes.status).toBe(401);
  });

  it('GET /api/v1/profiles lists default profile and allows creating a kids profile', async () => {
    const listRes = await request(app)
      .get('/api/v1/profiles')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    const createRes = await request(app)
      .post('/api/v1/profiles')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'Kids',
        isKids: true,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.isKids).toBe(true);
    expect(createRes.body.data.parentalControls.allowExplicit).toBe(false);
    profileId = createRes.body.data.id;
  });

  it('PUT & POST /api/v1/profiles/:profileId/pin sets and verifies PIN', async () => {
    const setRes = await request(app)
      .put(`/api/v1/profiles/${profileId}/pin`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ pin: '1234' });
    expect(setRes.status).toBe(200);

    const verifyOk = await request(app)
      .post(`/api/v1/profiles/${profileId}/pin/verify`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ pin: '1234' });
    expect(verifyOk.status).toBe(200);

    const verifyBad = await request(app)
      .post(`/api/v1/profiles/${profileId}/pin/verify`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ pin: '9999' });
    expect(verifyBad.status).toBe(401);
  });

  it('GET & DELETE /api/v1/devices lists and revokes user device', async () => {
    const listRes = await request(app)
      .get('/api/v1/devices')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);
    deviceId = listRes.body.data[0].id;

    const delRes = await request(app)
      .delete(`/api/v1/devices/${deviceId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(delRes.status).toBe(200);
  });

  it('POST /api/v1/auth/logout-all revokes all user sessions', async () => {
    const res = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
  });

  it('Rejects invalid UUID params and malformed JSON with 400 instead of 500', async () => {
    const badProfileRes = await request(app)
      .get('/api/v1/profiles/not-a-uuid')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(badProfileRes.status).toBe(400);
    expect(badProfileRes.body.error.code).toBe('VALIDATION_ERROR');

    const badDeviceRes = await request(app)
      .delete('/api/v1/devices/not-a-uuid')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(badDeviceRes.status).toBe(400);
    expect(badDeviceRes.body.error.code).toBe('VALIDATION_ERROR');

    const badJsonRes = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken"');
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.body.error.code).toBe('INVALID_JSON');
  });
});
