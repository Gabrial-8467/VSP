import crypto from 'node:crypto';
import { AuthRepository } from '../repositories/auth.repository.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyPassword,
} from '../utils/crypto.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../../../common/errors/AppError.js';
import { env } from '../../../config/env.js';
import { logger } from '../../../infrastructure/logging/logger.js';
import { LoginInput, RegisterInput } from '../schemas/auth.schemas.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export class AuthService {
  constructor(private readonly authRepo: AuthRepository = new AuthRepository()) {}

  async register(input: RegisterInput, ip?: string) {
    const existing = await this.authRepo.findUserByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);
    const verificationToken = generateOpaqueToken(32);
    const verificationTokenHash = hashToken(verificationToken);
    const verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await this.authRepo.createUserWithDefaults({
      email: input.email,
      phone: input.phone,
      passwordHash,
      verificationTokenHash,
      verificationExpiresAt,
    });

    let deviceId: string | undefined;
    if (input.device) {
      const device = await this.authRepo.upsertDevice(user.id, input.device, ip);
      deviceId = device.id;
    }

    const roles = user.userRoles.map((ur) => ur.role.name);
    const tokens = await this.issueTokenPair(user.id, user.email, roles, deviceId);

    logger.info({ userId: user.id }, 'User registered');

    return {
      user: {
        id: user.id,
        email: user.email,
        status: user.status,
        roles,
      },
      tokens,
      ...(env.NODE_ENV !== 'production' ? { verificationToken } : {}),
    };
  }

  async login(input: LoginInput, ip?: string) {
    const user = await this.authRepo.findUserByEmail(input.email);
    if (!user || !user.credentials) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (user.status === 'SUSPENDED' || user.status === 'DELETED') {
      throw new ForbiddenError('Account is suspended or unavailable', 'ACCOUNT_UNAVAILABLE');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenError(
        'Account is temporarily locked due to multiple failed login attempts',
        'ACCOUNT_LOCKED'
      );
    }

    const isValid = await verifyPassword(user.credentials.passwordHash, input.password);
    if (!isValid) {
      const nextAttempts = user.failedAttempts + 1;
      const lockedUntil =
        nextAttempts >= MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
          : null;
      await this.authRepo.recordFailedLogin(user.id, nextAttempts, lockedUntil);
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    await this.authRepo.recordSuccessfulLogin(user.id);

    let deviceId: string | undefined;
    if (input.device) {
      const device = await this.authRepo.upsertDevice(user.id, input.device, ip);
      deviceId = device.id;
    }

    const roles = user.userRoles.map((ur) => ur.role.name);
    const tokens = await this.issueTokenPair(user.id, user.email, roles, deviceId);

    logger.info({ userId: user.id, deviceId }, 'User logged in');

    return {
      user: {
        id: user.id,
        email: user.email,
        status: user.status,
        roles,
      },
      tokens,
    };
  }

  async refresh(rawRefreshToken: string) {
    const tokenHash = hashToken(rawRefreshToken);
    const existing = await this.authRepo.findRefreshTokenByHash(tokenHash);

    if (!existing) {
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }

    // Reuse detection: if token was already revoked, revoke the entire family
    if (existing.revokedAt) {
      await this.authRepo.revokeTokenFamily(existing.familyId);
      logger.warn(
        { userId: existing.userId, familyId: existing.familyId },
        'Refresh token reuse detected; token family revoked'
      );
      throw new UnauthorizedError('Refresh token reuse detected', 'TOKEN_REUSE_DETECTED');
    }

    if (existing.expiresAt < new Date()) {
      await this.authRepo.revokeRefreshTokenById(existing.id);
      throw new UnauthorizedError('Refresh token expired', 'REFRESH_TOKEN_EXPIRED');
    }

    if (existing.user.status === 'SUSPENDED' || existing.user.status === 'DELETED') {
      await this.authRepo.revokeTokenFamily(existing.familyId);
      throw new ForbiddenError('Account is suspended or unavailable', 'ACCOUNT_UNAVAILABLE');
    }

    const newRawToken = generateOpaqueToken(48);
    const newTokenHash = hashToken(newRawToken);
    const newExpiresAt = new Date(
      Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000
    );

    const rotated = await this.authRepo.rotateRefreshToken({
      oldTokenId: existing.id,
      userId: existing.userId,
      deviceId: existing.deviceId,
      familyId: existing.familyId,
      newTokenHash,
      newExpiresAt,
    });

    if (!rotated) {
      throw new UnauthorizedError('Refresh token reuse detected', 'TOKEN_REUSE_DETECTED');
    }

    const roles = existing.user.userRoles.map((ur) => ur.role.name);
    const accessToken = signAccessToken({
      sub: existing.userId,
      email: existing.user.email,
      roles,
      deviceId: existing.deviceId ?? undefined,
    });

    return {
      accessToken,
      refreshToken: newRawToken,
    };
  }

  async logout(rawRefreshToken: string) {
    const tokenHash = hashToken(rawRefreshToken);
    const existing = await this.authRepo.findRefreshTokenByHash(tokenHash);
    if (existing && !existing.revokedAt) {
      await this.authRepo.revokeRefreshTokenById(existing.id);
    }
  }

  async logoutAll(userId: string) {
    await this.authRepo.revokeAllUserTokens(userId);
    logger.info({ userId }, 'All user sessions revoked');
  }

  async verifyEmail(token: string) {
    const tokenHash = hashToken(token);
    const verified = await this.authRepo.verifyEmailByTokenHash(tokenHash);
    if (!verified) {
      throw new BadRequestError('Invalid or expired verification token', [], 'INVALID_TOKEN');
    }
  }

  async forgotPassword(email: string) {
    const user = await this.authRepo.findUserByEmail(email);
    if (!user) {
      // Prevent user enumeration
      return {};
    }

    const resetToken = generateOpaqueToken(32);
    const tokenHash = hashToken(resetToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await this.authRepo.createPasswordResetToken(user.id, tokenHash, expiresAt);
    logger.info({ userId: user.id }, 'Password reset token generated');

    return env.NODE_ENV !== 'production' ? { resetToken } : {};
  }

  async resetPassword(token: string, newPassword: string) {
    const tokenHash = hashToken(token);
    const newPasswordHash = await hashPassword(newPassword);
    const consumed = await this.authRepo.consumePasswordResetToken(tokenHash, newPasswordHash);
    if (!consumed) {
      throw new BadRequestError('Invalid or expired password reset token', [], 'INVALID_TOKEN');
    }
    logger.info({ userId: consumed.userId }, 'Password reset completed');
  }

  private async issueTokenPair(
    userId: string,
    email: string,
    roles: string[],
    deviceId?: string
  ) {
    const accessToken = signAccessToken({ sub: userId, email, roles, deviceId });
    const refreshToken = generateOpaqueToken(48);
    const tokenHash = hashToken(refreshToken);
    const familyId = crypto.randomUUID();
    const expiresAt = new Date(
      Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000
    );

    await this.authRepo.createRefreshToken({
      userId,
      deviceId,
      familyId,
      tokenHash,
      expiresAt,
    });

    return { accessToken, refreshToken };
  }
}
