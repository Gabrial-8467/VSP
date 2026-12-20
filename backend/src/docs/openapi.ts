import { Router, Request, Response } from 'express';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'OTT Video Streaming Platform API',
    version: '1.0.0',
    description: 'Production-ready REST API for Flutter Android/iOS OTT streaming clients.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health/ready': {
      get: { summary: 'Readiness probe (PostgreSQL & Redis)', responses: { '200': { description: 'Ready' } } },
    },
    '/auth/register': {
      post: { summary: 'Register a new user', responses: { '201': { description: 'Created' } } },
    },
    '/auth/login': {
      post: { summary: 'Authenticate user and issue JWT + refresh token', responses: { '200': { description: 'OK' } } },
    },
    '/auth/refresh': {
      post: { summary: 'Rotate refresh token with reuse detection', responses: { '200': { description: 'OK' } } },
    },
    '/profiles': {
      get: { summary: 'List user profiles', security: [{ bearerAuth: [] }], responses: { '200': { description: 'OK' } } },
      post: { summary: 'Create profile', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/catalog': {
      get: { summary: 'List published movies & series', responses: { '200': { description: 'OK' } } },
    },
    '/videos/upload-sessions': {
      post: { summary: 'Create presigned S3 upload session (Admin)', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/playback/sessions': {
      post: { summary: 'Authorize & start playback session', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/subscriptions/subscribe': {
      post: { summary: 'Subscribe to a plan', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/payments/webhooks/{provider}': {
      post: { summary: 'Idempotent payment webhook receiver', responses: { '200': { description: 'Received' } } },
    },
    '/search': {
      get: { summary: 'Search published catalog', responses: { '200': { description: 'OK' } } },
    },
  },
};

const router = Router();
router.get('/docs.json', (_req: Request, res: Response) => {
  res.json(openApiSpec);
});

export const docsRouter = router;
