import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { PlaybackService } from '../services/playback.service.js';
import {
  createPlaybackSessionSchema,
  profileQuerySchema,
  updateProgressSchema,
} from '../schemas/playback.schemas.js';
import { authenticate } from '../../identity/middleware/auth.middleware.js';
import { sendSuccess } from '../../../common/utils/response.js';

const router = Router();
const playbackService = new PlaybackService();
const uuidSchema = z.string().uuid('Invalid ID format');

router.use(authenticate);

router.post('/sessions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createPlaybackSessionSchema.parse(req.body);
    const result = await playbackService.createSession(req.user!.sub, input);
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
});

router.get('/sessions/:sessionId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sessionId = uuidSchema.parse(req.params.sessionId);
    const result = await playbackService.getSession(req.user!.sub, sessionId);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/sessions/:sessionId/progress',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sessionId = uuidSchema.parse(req.params.sessionId);
      const input = updateProgressSchema.parse(req.body);
      const result = await playbackService.updateProgress(req.user!.sub, sessionId, input);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/sessions/:sessionId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sessionId = uuidSchema.parse(req.params.sessionId);
    await playbackService.endSession(req.user!.sub, sessionId);
    sendSuccess(res, { message: 'Playback session ended' });
  } catch (err) {
    next(err);
  }
});

router.get('/continue-watching', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { profileId } = profileQuerySchema.parse(req.query);
    const items = await playbackService.getContinueWatching(req.user!.sub, profileId);
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

router.get('/history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { profileId } = profileQuerySchema.parse(req.query);
    const items = await playbackService.getWatchHistory(req.user!.sub, profileId);
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

router.delete('/history/:historyId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const historyId = uuidSchema.parse(req.params.historyId);
    await playbackService.removeFromHistory(req.user!.sub, historyId);
    sendSuccess(res, { message: 'Removed from watch history' });
  } catch (err) {
    next(err);
  }
});

export const playbackRouter = router;
