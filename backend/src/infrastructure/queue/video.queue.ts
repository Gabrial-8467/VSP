import { Queue } from 'bullmq';
import { env } from '../../config/env.js';

export const VIDEO_PROCESSING_QUEUE_NAME = 'video-processing';

export interface VideoTranscodeJobData {
  videoAssetId: string;
  sourceKey: string;
}

export const videoProcessingQueue = new Queue<VideoTranscodeJobData>(
  VIDEO_PROCESSING_QUEUE_NAME,
  {
    connection: {
      url: env.REDIS_URL,
      maxRetriesPerRequest: null,
    },
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
      removeOnComplete: { count: 500 },
      removeOnFail: { count: 1000 },
    },
  }
);

export async function enqueueVideoTranscode(data: VideoTranscodeJobData): Promise<string> {
  const job = await videoProcessingQueue.add('transcode-hls', data, {
    jobId: `transcode-${data.videoAssetId}`,
  });
  return job.id ?? `transcode-${data.videoAssetId}`;
}
