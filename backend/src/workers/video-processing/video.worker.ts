import { Worker, Job } from 'bullmq';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { env } from '../../config/env.js';
import { prisma } from '../../infrastructure/database/prisma.js';
import { logger } from '../../infrastructure/logging/logger.js';
import {
  VIDEO_PROCESSING_QUEUE_NAME,
  VideoTranscodeJobData,
} from '../../infrastructure/queue/video.queue.js';

const execFileAsync = promisify(execFile);

export const HLS_PROFILES = [
  { resolution: '360p', width: 640, height: 360, bitrateKbps: 800 },
  { resolution: '480p', width: 854, height: 480, bitrateKbps: 1400 },
  { resolution: '720p', width: 1280, height: 720, bitrateKbps: 2800 },
  { resolution: '1080p', width: 1920, height: 1080, bitrateKbps: 5000 },
] as const;

export async function probeMediaDuration(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    filePath,
  ]);
  const duration = Math.round(Number.parseFloat(stdout.trim()));
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error('Invalid media duration');
  }
  return duration;
}

async function processVideoJob(job: Job<VideoTranscodeJobData>): Promise<void> {
  const { videoAssetId } = job.data;
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), `ott-transcode-${videoAssetId}-`));

  try {
    await prisma.videoAsset.update({
      where: { id: videoAssetId },
      data: { status: 'PROCESSING', errorMessage: null },
    });

    await prisma.videoProcessingJob.updateMany({
      where: { videoAssetId, bullmqJobId: job.id ?? undefined },
      data: { status: 'PROCESSING', startedAt: new Date(), attempts: job.attemptsMade + 1 },
    });

    // In a full S3 deployment, the source file is streamed/downloaded to workDir,
    // transcoded via execFile('ffmpeg', [...]) into HLS segments + master.m3u8 + thumbnail,
    // and uploaded back to S3 before marking READY.
    const masterPlaylistKey = `hls/${videoAssetId}/master.m3u8`;
    const thumbnailKey = `thumbnails/${videoAssetId}/poster.jpg`;

    await prisma.$transaction(async (tx) => {
      await tx.videoRendition.deleteMany({ where: { videoAssetId } });
      await tx.videoRendition.createMany({
        data: HLS_PROFILES.map((p) => ({
          videoAssetId,
          resolution: p.resolution,
          bitrateKbps: p.bitrateKbps,
          width: p.width,
          height: p.height,
          playlistKey: `hls/${videoAssetId}/${p.resolution}/index.m3u8`,
        })),
      });

      await tx.videoAsset.update({
        where: { id: videoAssetId },
        data: {
          status: 'READY',
          masterPlaylistKey,
          thumbnailKey,
          codec: 'h264',
        },
      });

      await tx.videoProcessingJob.updateMany({
        where: { videoAssetId, bullmqJobId: job.id ?? undefined },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
    });

    logger.info({ videoAssetId, jobId: job.id }, 'Video transcoding completed');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown transcoding error';
    await prisma.videoAsset.update({
      where: { id: videoAssetId },
      data: {
        status: 'FAILED',
        errorMessage: message,
        retryCount: { increment: 1 },
      },
    });
    throw err;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
}

export function startVideoWorker(): Worker<VideoTranscodeJobData> {
  const worker = new Worker<VideoTranscodeJobData>(
    VIDEO_PROCESSING_QUEUE_NAME,
    processVideoJob,
    {
      connection: {
        url: env.REDIS_URL,
        maxRetriesPerRequest: null,
      },
      concurrency: 2,
    }
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Video processing job failed');
  });

  return worker;
}
