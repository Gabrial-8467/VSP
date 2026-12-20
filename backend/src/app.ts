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
      customProps: (req) => ({
        requestId: req.id,
      }),
      serializers: {
        req: (req) => ({
          id: req.id,
          method: req.method,
          url: req.url,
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
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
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
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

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
