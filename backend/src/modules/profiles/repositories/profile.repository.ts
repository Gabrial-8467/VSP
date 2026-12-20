import { prisma } from '../../../infrastructure/database/prisma.js';
import { CreateProfileInput, UpdateProfileInput } from '../schemas/profile.schemas.js';

export class ProfileRepository {
  async countByUserId(userId: string): Promise<number> {
    return prisma.profile.count({ where: { userId } });
  }

  async findAllByUserId(userId: string) {
    return prisma.profile.findMany({
      where: { userId },
      include: {
        preferences: true,
        parentalControls: true,
        pin: { select: { id: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findByIdAndUserId(id: string, userId: string) {
    return prisma.profile.findFirst({
      where: { id, userId },
      include: {
        preferences: true,
        parentalControls: true,
        pin: true,
      },
    });
  }

  async create(userId: string, input: CreateProfileInput) {
    const maxRating = input.isKids ? 'PG' : (input.maxMaturityRating ?? 'R');
    return prisma.profile.create({
      data: {
        userId,
        name: input.name,
        avatarUrl: input.avatarUrl ?? null,
        isKids: input.isKids,
        preferences: { create: {} },
        parentalControls: {
          create: {
            maxMaturityRating: maxRating,
            allowExplicit: !input.isKids,
          },
        },
      },
      include: {
        preferences: true,
        parentalControls: true,
      },
    });
  }

  async update(id: string, input: UpdateProfileInput) {
    return prisma.$transaction(async (tx) => {
      await tx.profile.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
          ...(input.isKids !== undefined ? { isKids: input.isKids } : {}),
        },
      });

      if (
        input.preferredLanguage !== undefined ||
        input.autoplayNext !== undefined ||
        input.autoplayPreviews !== undefined ||
        input.subtitlesEnabled !== undefined ||
        input.subtitleLanguage !== undefined
      ) {
        await tx.profilePreference.upsert({
          where: { profileId: id },
          create: {
            profileId: id,
            preferredLanguage: input.preferredLanguage ?? 'en',
            autoplayNext: input.autoplayNext ?? true,
            autoplayPreviews: input.autoplayPreviews ?? true,
            subtitlesEnabled: input.subtitlesEnabled ?? false,
            subtitleLanguage: input.subtitleLanguage ?? 'en',
          },
          update: {
            ...(input.preferredLanguage !== undefined
              ? { preferredLanguage: input.preferredLanguage }
              : {}),
            ...(input.autoplayNext !== undefined ? { autoplayNext: input.autoplayNext } : {}),
            ...(input.autoplayPreviews !== undefined
              ? { autoplayPreviews: input.autoplayPreviews }
              : {}),
            ...(input.subtitlesEnabled !== undefined
              ? { subtitlesEnabled: input.subtitlesEnabled }
              : {}),
            ...(input.subtitleLanguage !== undefined
              ? { subtitleLanguage: input.subtitleLanguage }
              : {}),
          },
        });
      }

      if (input.maxMaturityRating !== undefined || input.allowExplicit !== undefined) {
        await tx.parentalControl.upsert({
          where: { profileId: id },
          create: {
            profileId: id,
            maxMaturityRating: input.maxMaturityRating ?? 'PG-13',
            allowExplicit: input.allowExplicit ?? false,
          },
          update: {
            ...(input.maxMaturityRating !== undefined
              ? { maxMaturityRating: input.maxMaturityRating }
              : {}),
            ...(input.allowExplicit !== undefined ? { allowExplicit: input.allowExplicit } : {}),
          },
        });
      }

      return tx.profile.findUnique({
        where: { id },
        include: { preferences: true, parentalControls: true },
      });
    });
  }

  async delete(id: string) {
    return prisma.profile.delete({ where: { id } });
  }

  async upsertPin(profileId: string, pinHash: string) {
    return prisma.profilePin.upsert({
      where: { profileId },
      create: { profileId, pinHash },
      update: { pinHash },
    });
  }
}
