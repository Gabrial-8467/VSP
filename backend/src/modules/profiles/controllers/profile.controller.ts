import { Request, Response, NextFunction } from 'express';
import { ProfileService } from '../services/profile.service.js';
import {
  createProfileSchema,
  setPinSchema,
  updateProfileSchema,
  verifyPinSchema,
} from '../schemas/profile.schemas.js';
import { sendSuccess } from '../../../common/utils/response.js';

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
      const profile = await this.profileService.getProfile(
        req.user!.sub,
        String(req.params.profileId)
      );
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = updateProfileSchema.parse(req.body);
      const profile = await this.profileService.updateProfile(
        req.user!.sub,
        String(req.params.profileId),
        input
      );
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  };

  remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.profileService.deleteProfile(req.user!.sub, String(req.params.profileId));
      sendSuccess(res, { message: 'Profile deleted' });
    } catch (err) {
      next(err);
    }
  };

  setPin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { pin } = setPinSchema.parse(req.body);
      await this.profileService.setPin(req.user!.sub, String(req.params.profileId), pin);
      sendSuccess(res, { message: 'Profile PIN updated' });
    } catch (err) {
      next(err);
    }
  };

  verifyPin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { pin } = verifyPinSchema.parse(req.body);
      await this.profileService.verifyPin(req.user!.sub, String(req.params.profileId), pin);
      sendSuccess(res, { verified: true });
    } catch (err) {
      next(err);
    }
  };
}
