import { ProfileRepository } from '../repositories/profile.repository.js';
import { CreateProfileInput, UpdateProfileInput } from '../schemas/profile.schemas.js';
import {
  BadRequestError,
  NotFoundError,
  UnauthorizedError,
} from '../../../common/errors/AppError.js';
import { env } from '../../../config/env.js';
import { hashPassword, verifyPassword } from '../../identity/utils/crypto.js';

export class ProfileService {
  constructor(private readonly profileRepo: ProfileRepository = new ProfileRepository()) {}

  async listProfiles(userId: string) {
    const profiles = await this.profileRepo.findAllByUserId(userId);
    return profiles.map((p) => ({
      id: p.id,
      name: p.name,
      avatarUrl: p.avatarUrl,
      isKids: p.isKids,
      hasPin: Boolean(p.pin),
      preferences: p.preferences,
      parentalControls: p.parentalControls,
      createdAt: p.createdAt,
    }));
  }

  async createProfile(userId: string, input: CreateProfileInput) {
    const count = await this.profileRepo.countByUserId(userId);
    if (count >= env.MAX_PROFILES_PER_USER) {
      throw new BadRequestError(
        `Maximum of ${env.MAX_PROFILES_PER_USER} profiles per account reached`,
        [],
        'MAX_PROFILES_REACHED'
      );
    }

    return this.profileRepo.create(userId, input);
  }

  async getProfile(userId: string, profileId: string) {
    const profile = await this.profileRepo.findByIdAndUserId(profileId, userId);
    if (!profile) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    return {
      id: profile.id,
      name: profile.name,
      avatarUrl: profile.avatarUrl,
      isKids: profile.isKids,
      hasPin: Boolean(profile.pin),
      preferences: profile.preferences,
      parentalControls: profile.parentalControls,
      createdAt: profile.createdAt,
    };
  }

  async updateProfile(userId: string, profileId: string, input: UpdateProfileInput) {
    const existing = await this.profileRepo.findByIdAndUserId(profileId, userId);
    if (!existing) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    // Enforce kids profile restrictions server-side
    const sanitizedInput = { ...input };
    if (existing.isKids || input.isKids) {
      sanitizedInput.allowExplicit = false;
      if (
        sanitizedInput.maxMaturityRating &&
        !['G', 'PG'].includes(sanitizedInput.maxMaturityRating)
      ) {
        sanitizedInput.maxMaturityRating = 'PG';
      }
    }

    return this.profileRepo.update(profileId, sanitizedInput);
  }

  async deleteProfile(userId: string, profileId: string) {
    const existing = await this.profileRepo.findByIdAndUserId(profileId, userId);
    if (!existing) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    const count = await this.profileRepo.countByUserId(userId);
    if (count <= 1) {
      throw new BadRequestError('Cannot delete the last remaining profile', [], 'LAST_PROFILE');
    }

    await this.profileRepo.delete(profileId);
  }

  async setPin(userId: string, profileId: string, pin: string) {
    const existing = await this.profileRepo.findByIdAndUserId(profileId, userId);
    if (!existing) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }

    const pinHash = await hashPassword(pin);
    await this.profileRepo.upsertPin(profileId, pinHash);
  }

  async verifyPin(userId: string, profileId: string, pin: string) {
    const existing = await this.profileRepo.findByIdAndUserId(profileId, userId);
    if (!existing) {
      throw new NotFoundError('Profile not found', 'PROFILE_NOT_FOUND');
    }
    if (!existing.pin) {
      throw new BadRequestError('Profile does not have a PIN configured', [], 'PIN_NOT_SET');
    }

    const valid = await verifyPassword(existing.pin.pinHash, pin);
    if (!valid) {
      throw new UnauthorizedError('Invalid profile PIN', 'INVALID_PIN');
    }
  }
}
