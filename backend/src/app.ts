import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './infrastructure/logging/logger.js';
import { requestIdMiddleware } from './common/middleware/requestId.js';
import { errorHandler } from './common/middleware/errorHandler.js';
import { notFoundHandler } from './common/middleware/notFoundHandler.js';
import { healthRouter } from './modules/health/routes/health.routes.js';
import { authRouter } from './modules/identity/routes/auth.routes.js';
import { profileRouter } from './modules/profiles/routes/profile.routes.js';
import { deviceRouter } from './modules/devices/routes/device.routes.js';
import { genreRouter } from './modules/genres/routes/genre.routes.js';
import { personRouter } from './modules/people/routes/person.routes.js';
import { catalogRouter } from './modules/catalog/routes/catalog.routes.js';
import { videoRouter } from './modules/video/routes/video.routes.js';
import { playbackRouter } from './modules/playback/routes/playback.routes.js';
import { subscriptionRouter } from './modules/subscriptions/routes/subscription.routes.js';
import { paymentRouter } from './modules/payments/routes/payment.routes.js';
import { engagementRouter } from './modules/engagement/routes/engagement.routes.js';
import { searchRouter } from './modules/search/routes/search.routes.js';
import { recommendationRouter } from './modules/recommendations/routes/recommendation.routes.js';
import { notificationRouter } from './modules/notifications/routes/notification.routes.js';
import { docsRouter } from './docs/openapi.js';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(requestIdMiddleware);

  app.use(
    pinoHttp({
      logger,
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      customSuccessMessage: (req, res, responseTime) =>
        `${req.method} ${req.originalUrl || req.url} ${res.statusCode} (${Math.round(responseTime)}ms)`,
      customErrorMessage: (req, res, err) =>
        `${req.method} ${req.originalUrl || req.url} ${res.statusCode} - ${err.message}`,
      serializers: {
        req: (req) => ({
          id: req.id,
          method: req.method,
          url: req.originalUrl || req.url,
        }),
        res: (res) => ({
          statusCode: res.statusCode,
        }),
      },
      autoLogging: env.NODE_ENV !== 'test',
    })
  );

  app.use(helmet());

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          env.CORS_ORIGINS.includes(origin) ||
          (env.NODE_ENV === 'development' &&
            /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
        ) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    })
  );

  app.use(compression());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  const uploadsDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../uploads'
  );
  app.use('/uploads', express.static(uploadsDir));

  app.get(['/', env.API_PREFIX], (_req, res) => {
    res.type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>OTT Streaming Platform — Backend API</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, sans-serif; background: #09090b; color: #fafafa; margin: 0; padding: 2.5rem 1.5rem; }
    .container { max-width: 780px; margin: 0 auto; }
    .header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 2rem; }
    .brand { font-size: 1.5rem; font-weight: 800; letter-spacing: 0.04em; color: #e50914; }
    .badge { background: #16a34a; color: #fff; font-weight: 700; padding: 0.25rem 0.75rem; border-radius: 999px; font-size: 0.75rem; }
    .hero { background: linear-gradient(135deg, #18181b 0%, #27272a 100%); border: 1px solid #3f3f46; border-radius: 14px; padding: 2rem; margin-bottom: 1.5rem; }
    .hero h1 { margin: 0 0 0.5rem; font-size: 1.75rem; }
    .hero p { margin: 0; color: #a1a1aa; line-height: 1.5; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; }
    .card { background: #18181b; border: 1px solid #27272a; border-radius: 10px; padding: 1.25rem; transition: border-color 0.2s; }
    .card:hover { border-color: #e50914; }
    .card h3 { margin: 0 0 0.4rem; font-size: 1rem; color: #f4f4f5; }
    .card p { margin: 0 0 0.75rem; font-size: 0.85rem; color: #a1a1aa; }
    .card a { color: #e50914; font-weight: 600; font-size: 0.85rem; text-decoration: none; }
    .card a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="brand">STREAMCORE OTT</div>
      <span class="badge">API v1 ONLINE</span>
    </div>
    <div class="hero">
      <h1>OTT Video Streaming Backend</h1>
      <p>Powering Flutter (Android &amp; iOS) with adaptive HLS streaming, multi-profile parental controls, subscriptions, and personalized discovery.</p>
    </div>
    <div class="grid">
      <div class="card">
        <h3>Catalog &amp; Discovery</h3>
        <p>Browse published movies, series, genres, and trending titles.</p>
        <a href="/api/v1/catalog">GET /api/v1/catalog &rarr;</a>
      </div>
      <div class="card">
        <h3>Trending Now</h3>
        <p>Real-time trending movies and series.</p>
        <a href="/api/v1/recommendations/trending">GET /recommendations/trending &rarr;</a>
      </div>
      <div class="card">
        <h3>OpenAPI Spec</h3>
        <p>Full REST API v1 specification (JSON).</p>
        <a href="/api/v1/docs.json">GET /api/v1/docs.json &rarr;</a>
      </div>
      <div class="card">
        <h3>System Health</h3>
        <p>Live PostgreSQL &amp; Redis readiness probe.</p>
        <a href="/health/ready">GET /health/ready &rarr;</a>
      </div>
    </div>
  </div>
</body>
</html>`);
  });

  app.use(healthRouter);

  app.use(`${env.API_PREFIX}/auth`, authRouter);
  app.use(`${env.API_PREFIX}/profiles`, profileRouter);
  app.use(`${env.API_PREFIX}/devices`, deviceRouter);
  app.use(`${env.API_PREFIX}/genres`, genreRouter);
  app.use(`${env.API_PREFIX}/people`, personRouter);
  app.use(`${env.API_PREFIX}/catalog`, catalogRouter);
  app.use(`${env.API_PREFIX}/videos`, videoRouter);
  app.use(`${env.API_PREFIX}/playback`, playbackRouter);
  app.use(`${env.API_PREFIX}/subscriptions`, subscriptionRouter);
  app.use(`${env.API_PREFIX}/payments`, paymentRouter);
  app.use(`${env.API_PREFIX}/engagement`, engagementRouter);
  app.use(`${env.API_PREFIX}/search`, searchRouter);
  app.use(`${env.API_PREFIX}/recommendations`, recommendationRouter);
  app.use(`${env.API_PREFIX}/notifications`, notificationRouter);
  app.use(`${env.API_PREFIX}`, docsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
