# Deployment Guide

## Docker Production Build
```bash
docker build -f docker/Dockerfile -t ott-backend:latest .
```

## Required Production Environment Variables
- `NODE_ENV=production`
- `DATABASE_URL` (PostgreSQL with connection pooling)
- `REDIS_URL`
- `JWT_ACCESS_SECRET` (min 32 chars, injected via secrets manager)
- `PAYMENT_WEBHOOK_SECRET`
- `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`

## Database Migrations
Run before starting new API containers:
```bash
npx prisma migrate deploy
```
