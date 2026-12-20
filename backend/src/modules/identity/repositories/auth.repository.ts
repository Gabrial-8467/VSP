import { prisma } from '../../../infrastructure/database/prisma.js';
import { DeviceInfoInput } from '../schemas/auth.schemas.js';

export class AuthRepository {
  async findUserByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include: {
        credentials: true,
        userRoles: {
          include: { role: true },
        },
      },
    });
  }

  async findUserById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });
  }

  async createUserWithDefaults(params: {
    email: string;
    phone?: string;
    passwordHash: string;
    verificationTokenHash: string;
    verificationExpiresAt: Date;
  }) {
    return prisma.$transaction(async (tx) => {
      const userRole = await tx.role.upsert({
        where: { name: 'USER' },
        update: {},
        create: { name: 'USER', description: 'Standard OTT platform user' },
      });

      const user = await tx.user.create({
        data: {
          email: params.email,
          phone: params.phone ?? null,
          status: 'PENDING_VERIFICATION',
          credentials: {
            create: {
              passwordHash: params.passwordHash,
            },
          },
          userRoles: {
            create: {
              roleId: userRole.id,
            },
          },
          emailVerifications: {
            create: {
              tokenHash: params.verificationTokenHash,
              expiresAt: params.verificationExpiresAt,
            },
          },
          profiles: {
            create: {
              name: 'Default',
              isKids: false,
              preferences: { create: {} },
              parentalControls: { create: {} },
            },
          },
        },
        include: {
          userRoles: { include: { role: true } },
        },
      });

      return user;
    });
  }

  async upsertDevice(userId: string, device: DeviceInfoInput, ip?: string) {
    return prisma.userDevice.upsert({
      where: {
        userId_deviceKey: {
          userId,
          deviceKey: device.deviceKey,
        },
      },
      update: {
        deviceName: device.deviceName,
        platform: device.platform,
        osVersion: device.osVersion ?? null,
        appVersion: device.appVersion ?? null,
        lastIp: ip ?? null,
        lastSeenAt: new Date(),
        isRevoked: false,
      },
      create: {
        userId,
        deviceKey: device.deviceKey,
        deviceName: device.deviceName,
        platform: device.platform,
        osVersion: device.osVersion ?? null,
        appVersion: device.appVersion ?? null,
        lastIp: ip ?? null,
      },
    });
  }

  async recordFailedLogin(userId: string, failedAttempts: number, lockedUntil: Date | null) {
    return prisma.user.update({
      where: { id: userId },
      data: { failedAttempts, lockedUntil },
    });
  }

  async recordSuccessfulLogin(userId: string) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        failedAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });
  }

  async createRefreshToken(params: {
    userId: string;
    deviceId?: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
  }) {
    return prisma.refreshToken.create({
      data: {
        userId: params.userId,
        deviceId: params.deviceId ?? null,
        familyId: params.familyId,
        tokenHash: params.tokenHash,
        expiresAt: params.expiresAt,
      },
    });
  }

  async findRefreshTokenByHash(tokenHash: string) {
    return prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            userRoles: { include: { role: true } },
          },
        },
      },
    });
  }

  async rotateRefreshToken(params: {
    oldTokenId: string;
    userId: string;
    deviceId: string | null;
    familyId: string;
    newTokenHash: string;
    newExpiresAt: Date;
  }) {
    return prisma.$transaction(async (tx) => {
      const next = await tx.refreshToken.create({
        data: {
          userId: params.userId,
          deviceId: params.deviceId,
          familyId: params.familyId,
          tokenHash: params.newTokenHash,
          expiresAt: params.newExpiresAt,
        },
      });

      const updated = await tx.refreshToken.updateMany({
        where: { id: params.oldTokenId, revokedAt: null },
        data: {
          revokedAt: new Date(),
          replacedById: next.id,
        },
      });

      if (updated.count === 0) {
        await tx.refreshToken.updateMany({
          where: { familyId: params.familyId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return null;
      }

      return next;
    });
  }

  async revokeTokenFamily(familyId: string) {
    return prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeRefreshTokenById(id: string) {
    return prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserTokens(userId: string) {
    return prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async verifyEmailByTokenHash(tokenHash: string) {
    return prisma.$transaction(async (tx) => {
      const record = await tx.emailVerification.findUnique({
        where: { tokenHash },
      });
      if (!record || record.verifiedAt || record.expiresAt < new Date()) {
        return null;
      }

      await tx.emailVerification.update({
        where: { id: record.id },
        data: { verifiedAt: new Date() },
      });

      await tx.user.updateMany({
        where: { id: record.userId, status: 'PENDING_VERIFICATION' },
        data: {
          emailVerified: true,
          status: 'ACTIVE',
        },
      });

      return record;
    });
  }

  async createPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date) {
    return prisma.passwordResetToken.create({
      data: { userId, tokenHash, expiresAt },
    });
  }

  async consumePasswordResetToken(tokenHash: string, newPasswordHash: string) {
    return prisma.$transaction(async (tx) => {
      const record = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
      });
      if (!record || record.usedAt || record.expiresAt < new Date()) {
        return null;
      }

      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });

      await tx.userCredential.update({
        where: { userId: record.userId },
        data: { passwordHash: newPasswordHash },
      });

      await tx.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      return record;
    });
  }
}
