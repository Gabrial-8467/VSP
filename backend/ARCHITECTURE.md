# Architecture Overview

- **Pattern**: Modular Monolith (`src/modules/*`) with strict domain boundaries.
- **Database**: PostgreSQL 16 + Prisma ORM with normalized tables, UUID PKs, foreign keys, and transactional state transitions.
- **Async Processing**: Redis + BullMQ (`src/workers/video-processing/video.worker.ts`) for FFmpeg HLS transcoding.
- **Media Storage**: S3-compatible object storage (`src/infrastructure/storage/s3.ts`) with short-lived presigned upload/playback URLs.
- **Observability**: Pino structured JSON logging with PII redaction and `X-Request-Id` correlation.
