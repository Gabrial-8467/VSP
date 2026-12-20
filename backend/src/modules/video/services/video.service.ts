import crypto from 'node:crypto';
import path from 'node:path';
import { prisma } from '../../../infrastructure/database/prisma.js';
import { ObjectStorageService, storageService } from '../../../infrastructure/storage/s3.js';
import { enqueueVideoTranscode } from '../../../infrastructure/queue/video.queue.js';
import { BadRequestError, NotFoundError } from '../../../common/errors/AppError.js';
import { CreateUploadSessionInput } from '../schemas/video.schemas.js';

export class VideoService {
  constructor(private readonly storage: ObjectStorageService = storageService) {}

  async createUploadSession(userId: string, input: CreateUploadSessionInput) {
    const ext = path.extname(input.fileName).toLowerCase() || '.mp4';
    const assetId = crypto.randomUUID();
    const storageKey = `uploads/${assetId}/source${ext}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const uploadUrl = await this.storage.createPresignedUploadUrl(
      storageKey,
      input.mimeType,
      900
    );

    const result = await prisma.$transaction(async (tx) => {
      const asset = await tx.videoAsset.create({
        data: {
          id: assetId,
          contentId: input.contentId ?? null,
          episodeId: input.episodeId ?? null,
          status: 'UPLOADING',
          sourceKey: storageKey,
        },
      });

      const session = await tx.videoUploadSession.create({
        data: {
          videoAssetId: asset.id,
          uploadedByUserId: userId,
          storageKey,
          expectedSizeBytes: BigInt(input.expectedSizeBytes),
          mimeType: input.mimeType,
          status: 'PENDING',
          expiresAt,
        },
      });

      return { asset, session };
    });

    return {
      videoAssetId: result.asset.id,
      uploadSessionId: result.session.id,
      uploadUrl,
      storageKey,
      expiresAt,
    };
  }

  async completeUploadSession(sessionId: string) {
    const session = await prisma.videoUploadSession.findUnique({
      where: { id: sessionId },
      include: { videoAsset: true },
    });

    if (!session) {
      throw new NotFoundError('Upload session not found', 'UPLOAD_SESSION_NOT_FOUND');
    }

    // Idempotent: if already completed, return current asset state
    if (session.status === 'COMPLETED') {
      return {
        videoAssetId: session.videoAssetId,
        status: session.videoAsset.status,
        idempotent: true,
      };
    }

    if (session.expiresAt < new Date() || session.status === 'EXPIRED') {
      await prisma.videoUploadSession.update({
        where: { id: sessionId },
        data: { status: 'EXPIRED' },
      });
      throw new BadRequestError('Upload session has expired', [], 'UPLOAD_SESSION_EXPIRED');
    }

    const head = await this.storage.headObject(session.storageKey);
    if (!head || head.contentLength <= 0) {
      throw new BadRequestError(
        'Uploaded media object not found or empty in storage',
        [],
        'UPLOAD_INCOMPLETE'
      );
    }

    const bullmqJobId = await enqueueVideoTranscode({
      videoAssetId: session.videoAssetId,
      sourceKey: session.storageKey,
    });

    await prisma.$transaction(async (tx) => {
      await tx.videoUploadSession.update({
        where: { id: sessionId },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      await tx.videoAsset.update({
        where: { id: session.videoAssetId },
        data: { status: 'QUEUED' },
      });

      await tx.videoProcessingJob.create({
        data: {
          videoAssetId: session.videoAssetId,
          bullmqJobId,
          status: 'QUEUED',
        },
      });
    });

    return {
      videoAssetId: session.videoAssetId,
      status: 'QUEUED',
      jobId: bullmqJobId,
    };
  }

  async getStatus(videoAssetId: string) {
    const asset = await prisma.videoAsset.findUnique({
      where: { id: videoAssetId },
      include: {
        renditions: true,
        processingJobs: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });
    if (!asset || asset.status === 'DELETED') {
      throw new NotFoundError('Video asset not found', 'VIDEO_NOT_FOUND');
    }
    return asset;
  }

  async retryProcessing(videoAssetId: string) {
    const asset = await prisma.videoAsset.findUnique({ where: { id: videoAssetId } });
    if (!asset || asset.status === 'DELETED') {
      throw new NotFoundError('Video asset not found', 'VIDEO_NOT_FOUND');
    }
    if (asset.status !== 'FAILED') {
      throw new BadRequestError(
        'Only FAILED video assets can be retried',
        [],
        'INVALID_STATE_TRANSITION'
      );
    }

    const bullmqJobId = await enqueueVideoTranscode({
      videoAssetId: asset.id,
      sourceKey: asset.sourceKey,
    });

    await prisma.$transaction(async (tx) => {
      await tx.videoAsset.update({
        where: { id: asset.id },
        data: { status: 'QUEUED', errorMessage: null },
      });
      await tx.videoProcessingJob.create({
        data: {
          videoAssetId: asset.id,
          bullmqJobId,
          status: 'QUEUED',
        },
      });
    });

    return { videoAssetId: asset.id, status: 'QUEUED', jobId: bullmqJobId };
  }

  async deleteAsset(videoAssetId: string) {
    const asset = await prisma.videoAsset.findUnique({ where: { id: videoAssetId } });
    if (!asset || asset.status === 'DELETED') {
      throw new NotFoundError('Video asset not found', 'VIDEO_NOT_FOUND');
    }
    await prisma.videoAsset.update({
      where: { id: videoAssetId },
      data: { status: 'DELETED' },
    });
  }
}
