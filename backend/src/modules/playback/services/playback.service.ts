import { prisma } from '../../../infrastructure/database/prisma.js';
import { storageService } from '../../../infrastructure/storage/s3.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
} from '../../../common/errors/AppError.js';
import {
  CreatePlaybackSessionInput,
  UpdateProgressInput,
} from '../schemas/playback.schemas.js';

const MATURITY_ORDER: Record<string, number> = {
  G: 1,
  PG: 2,
  PG_13: 3,
  'PG-13': 3,
  R: 4,
  NC_17: 5,
  'NC-17': 5,
};

const MAX_CONCURRENT_SESSIONS = 3;

export class PlaybackService {
  async createSession(userId: string, input: CreatePlaybackSessionInput) {
    const profile = await prisma.profile.findFirst({
      where: { id: input.profileId, userId },
      include: { parentalControls: true },
    });
    if (!profile) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    const content = await prisma.content.findFirst({
      where: { id: input.contentId, status: 'PUBLISHED', deletedAt: null },
      include: { movie: true },
    });
    if (!content) {
      throw new NotFoundError('Content not found or unavailable', 'CONTENT_NOT_FOUND');
    }

    // Enforce parental / kids restrictions
    const contentRating = MATURITY_ORDER[content.maturityRating] ?? 3;
    const maxAllowedRating = profile.isKids
      ? MATURITY_ORDER.PG
      : (MATURITY_ORDER[profile.parentalControls?.maxMaturityRating ?? 'NC_17'] ?? 5);

    if (contentRating > maxAllowedRating) {
      throw new ForbiddenError(
        'Content exceeds profile maturity rating restrictions',
        'PARENTAL_RESTRICTION'
      );
    }

    const videoAsset = await prisma.videoAsset.findFirst({
      where: input.episodeId
        ? { episodeId: input.episodeId, status: { not: 'DELETED' } }
        : { contentId: input.contentId, status: { not: 'DELETED' } },
      orderBy: { createdAt: 'desc' },
    });

    if (!videoAsset || videoAsset.status !== 'READY' || !videoAsset.masterPlaylistKey) {
      throw new BadRequestError('Video is not ready for playback', [], 'VIDEO_NOT_READY');
    }

    const activeCount = await prisma.playbackSession.count({
      where: { userId, status: 'ACTIVE' },
    });
    if (activeCount >= MAX_CONCURRENT_SESSIONS) {
      throw new TooManyRequestsError(
        `Maximum of ${MAX_CONCURRENT_SESSIONS} concurrent playback sessions reached`,
        'CONCURRENT_PLAYBACK_LIMIT'
      );
    }

    const existingHistory = await prisma.watchHistory.findFirst({
      where: {
        profileId: profile.id,
        contentId: content.id,
        episodeId: input.episodeId ?? null,
      },
    });

    const session = await prisma.playbackSession.create({
      data: {
        userId,
        profileId: profile.id,
        deviceId: input.deviceId ?? null,
        contentId: content.id,
        episodeId: input.episodeId ?? null,
        videoAssetId: videoAsset.id,
        status: 'ACTIVE',
        lastPositionSeconds: existingHistory?.lastPositionSeconds ?? 0,
      },
    });

    const streamUrl = videoAsset.masterPlaylistKey.startsWith('http')
      ? videoAsset.masterPlaylistKey
      : await storageService.createPresignedReadUrl(
          videoAsset.masterPlaylistKey,
          3600
        );

    return {
      sessionId: session.id,
      streamUrl,
      resumePositionSeconds: session.lastPositionSeconds,
      expiresInSeconds: 3600,
    };
  }

  async getSession(userId: string, sessionId: string) {
    const session = await prisma.playbackSession.findFirst({
      where: { id: sessionId, userId },
    });
    if (!session) {
      throw new NotFoundError('Playback session not found', 'SESSION_NOT_FOUND');
    }
    return session;
  }

  async updateProgress(userId: string, sessionId: string, input: UpdateProgressInput) {
    const session = await prisma.playbackSession.findFirst({
      where: { id: sessionId, userId },
    });
    if (!session) {
      throw new NotFoundError('Playback session not found', 'SESSION_NOT_FOUND');
    }
    if (session.status !== 'ACTIVE') {
      throw new BadRequestError('Playback session is not active', [], 'SESSION_NOT_ACTIVE');
    }

    const duration = input.durationSeconds ?? 0;
    const completed = duration > 0 && input.positionSeconds / duration >= 0.9;

    await prisma.$transaction(async (tx) => {
      await tx.playbackSession.update({
        where: { id: sessionId },
        data: {
          lastPositionSeconds: input.positionSeconds,
          lastHeartbeatAt: new Date(),
        },
      });

      const existing = await tx.watchHistory.findFirst({
        where: {
          profileId: session.profileId,
          contentId: session.contentId,
          episodeId: session.episodeId,
        },
      });

      if (existing) {
        await tx.watchHistory.update({
          where: { id: existing.id },
          data: {
            lastPositionSeconds: input.positionSeconds,
            ...(duration > 0 ? { durationSeconds: duration } : {}),
            completed: existing.completed || completed,
            lastWatchedAt: new Date(),
          },
        });
      } else {
        await tx.watchHistory.create({
          data: {
            profileId: session.profileId,
            contentId: session.contentId,
            episodeId: session.episodeId,
            lastPositionSeconds: input.positionSeconds,
            durationSeconds: duration,
            completed,
          },
        });
      }
    });

    return {
      sessionId,
      lastPositionSeconds: input.positionSeconds,
      completed,
    };
  }

  async endSession(userId: string, sessionId: string) {
    const session = await prisma.playbackSession.findFirst({
      where: { id: sessionId, userId },
    });
    if (!session) {
      throw new NotFoundError('Playback session not found', 'SESSION_NOT_FOUND');
    }

    await prisma.playbackSession.update({
      where: { id: sessionId },
      data: { status: 'ENDED', endedAt: new Date() },
    });
  }

  async getContinueWatching(userId: string, profileId: string) {
    const profile = await prisma.profile.findFirst({ where: { id: profileId, userId } });
    if (!profile) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    return prisma.watchHistory.findMany({
      where: { profileId, completed: false, lastPositionSeconds: { gt: 0 } },
      orderBy: { lastWatchedAt: 'desc' },
      take: 20,
    });
  }

  async getWatchHistory(userId: string, profileId: string) {
    const profile = await prisma.profile.findFirst({ where: { id: profileId, userId } });
    if (!profile) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    return prisma.watchHistory.findMany({
      where: { profileId },
      orderBy: { lastWatchedAt: 'desc' },
      take: 50,
    });
  }

  async removeFromHistory(userId: string, historyId: string) {
    const item = await prisma.watchHistory.findUnique({ where: { id: historyId } });
    if (!item) {
      throw new NotFoundError('Watch history item not found', 'HISTORY_NOT_FOUND');
    }

    const profile = await prisma.profile.findFirst({
      where: { id: item.profileId, userId },
    });
    if (!profile) {
      throw new NotFoundError('Watch history item not found', 'HISTORY_NOT_FOUND');
    }

    await prisma.watchHistory.delete({ where: { id: historyId } });
  }
}
