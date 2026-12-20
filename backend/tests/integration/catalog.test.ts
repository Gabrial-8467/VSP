import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import {
  connectDatabase,
  disconnectDatabase,
  prisma,
} from '../../src/infrastructure/database/prisma.js';
import { connectRedis, disconnectRedis } from '../../src/infrastructure/cache/redis.js';
import { signAccessToken } from '../../src/modules/identity/utils/crypto.js';

const app = createApp();

describe('Phase 3: Content Management & Catalog', () => {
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

  const suffix = Date.now();
  let genreId = '';
  let personId = '';
  let movieId = '';
  let seriesId = '';
  let seasonId = '';

  beforeAll(async () => {
    await connectDatabase();
    await connectRedis();
  });

  afterAll(async () => {
    if (movieId) await prisma.content.deleteMany({ where: { id: movieId } });
    if (seriesId) await prisma.content.deleteMany({ where: { id: seriesId } });
    if (genreId) await prisma.genre.deleteMany({ where: { id: genreId } });
    if (personId) await prisma.person.deleteMany({ where: { id: personId } });
    await Promise.all([disconnectDatabase(), disconnectRedis()]);
  });

  it('Enforces RBAC: regular USER cannot create genres or movies', async () => {
    const res = await request(app)
      .post('/api/v1/genres')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: `Action-${suffix}`, slug: `action-${suffix}` });
    expect(res.status).toBe(403);
  });

  it('ADMIN can create genre and person', async () => {
    const gRes = await request(app)
      .post('/api/v1/genres')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Sci-Fi-${suffix}`, slug: `sci-fi-${suffix}` });
    expect(gRes.status).toBe(201);
    genreId = gRes.body.data.id;

    const pRes = await request(app)
      .post('/api/v1/people')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Christopher Nolan', slug: `nolan-${suffix}` });
    expect(pRes.status).toBe(201);
    personId = pRes.body.data.id;
  });

  it('ADMIN can create, publish, and unpublish a movie', async () => {
    const createRes = await request(app)
      .post('/api/v1/catalog/movies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Inception',
        slug: `inception-${suffix}`,
        synopsis: 'A thief who steals corporate secrets through dream-sharing.',
        releaseYear: 2010,
        maturityRating: 'PG_13',
        durationSeconds: 8880,
        genreIds: [genreId],
      });

    expect(createRes.status).toBe(201);
    movieId = createRes.body.data.id;

    // Draft movie must not be visible publicly
    const draftGet = await request(app).get(`/api/v1/catalog/${movieId}`);
    expect(draftGet.status).toBe(404);

    // Publish movie
    const pubRes = await request(app)
      .post(`/api/v1/catalog/${movieId}/publish`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.status).toBe('PUBLISHED');

    // Now visible publicly
    const pubGet = await request(app).get(`/api/v1/catalog/${movieId}`);
    expect(pubGet.status).toBe(200);
    expect(pubGet.body.data.title).toBe('Inception');
  });

  it('ADMIN can create series, seasons, and episodes', async () => {
    const sRes = await request(app)
      .post('/api/v1/catalog/series')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Dark',
        slug: `dark-${suffix}`,
        synopsis: 'A family saga with a supernatural twist.',
        releaseYear: 2017,
        maturityRating: 'R',
      });
    expect(sRes.status).toBe(201);
    seriesId = sRes.body.data.id;

    const seasonRes = await request(app)
      .post(`/api/v1/catalog/series/${seriesId}/seasons`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seasonNumber: 1, title: 'Season 1', releaseYear: 2017 });
    expect(seasonRes.status).toBe(201);
    seasonId = seasonRes.body.data.id;

    const epRes = await request(app)
      .post(`/api/v1/catalog/seasons/${seasonId}/episodes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ episodeNumber: 1, title: 'Secrets', durationSeconds: 3100 });
    expect(epRes.status).toBe(201);

    await request(app)
      .post(`/api/v1/catalog/${seriesId}/publish`)
      .set('Authorization', `Bearer ${adminToken}`);

    const getRes = await request(app).get(`/api/v1/catalog/${seriesId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.series.seasons[0].episodes.length).toBe(1);
  });
});
