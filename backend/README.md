# OTT Streaming Platform Backend

Production-ready modular monolith backend for a Flutter (Android/iOS) OTT video streaming platform, built with Node.js, Express.js, TypeScript, PostgreSQL (Prisma), Redis, BullMQ, FFmpeg, and S3-compatible object storage.

## Quick Start

```bash
cd backend
cp .env.example .env
docker compose -f docker/docker-compose.yml up -d postgres redis
npm install
npx prisma migrate dev
npm run dev
```

## Verification Commands

```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint
npm test            # Vitest + Supertest integration suite
npm run build       # Production build to dist/
```

## API Documentation
OpenAPI 3.0 specification is served at `GET /api/v1/docs.json`.
Health probes: `GET /health`, `GET /health/live`, `GET /health/ready`.
