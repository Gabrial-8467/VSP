import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ProfileService } from '../services/profile.service.js';
import {
  createProfileSchema,
  setPinSchema,
  updateProfileSchema,
  verifyPinSchema,
} from '../schemas/profile.schemas.js';
import { sendSuccess } from '../../../common/utils/response.js';

const uuidSchema = z.string().uuid('Invalid profile ID format');

export class ProfileController {
  constructor(private readonly profileService: ProfileService = new ProfileService()) {}

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const profiles = await this.profileService.listProfiles(req.user!.sub);
      sendSuccess(res, profiles);
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createProfileSchema.parse(req.body);
      const profile = await this.profileService.createProfile(req.user!.sub, input);
      sendSuccess(res, profile, 201);
    } catch (err) {
      next(err);
    }
  };

  getOne = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const profileId = uuidSchema.parse(req.params.profileId);
      const profile = await this.profileService.getProfile(req.user!.sub, profileId);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const profileId = uuidSchema.parse(req.params.profileId);
      const input = updateProfileSchema.parse(req.body);
      const profile = await this.profileService.updateProfile(req.user!.sub, profileId, input);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const profileId = uuidSchema.parse(req.params.profileId);
      await this.profileService.deleteProfile(req.user!.sub, profileId);
      sendSuccess(res, { message: 'Profile deleted' });
    } catch (err) {
      next(err);
    }
  };

  setPin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const profileId = uuidSchema.parse(req.params.profileId);
      const { pin } = setPinSchema.parse(req.body);
      await this.profileService.setPin(req.user!.sub, profileId, pin);
      sendSuccess(res, { message: 'Profile PIN updated' });
    } catch (err) {
      next(err);
    }
  };

  verifyPin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const profileId = uuidSchema.parse(req.params.profileId);
      const { pin } = verifyPinSchema.parse(req.body);
      await this.profileService.verifyPin(req.user!.sub, profileId, pin);
      sendSuccess(res, { verified: true });
    } catch (err) {
      next(err);
    }
  };
}
