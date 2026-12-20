import { z } from 'zod';

export const createPlaybackSessionSchema = z.object({
  profileId: z.string().uuid(),
  contentId: z.string().uuid(),
  episodeId: z.string().uuid().optional(),
  deviceId: z.string().uuid().optional(),
});

export const updateProgressSchema = z.object({
  positionSeconds: z.coerce.number().int().min(0),
  durationSeconds: z.coerce.number().int().positive().optional(),
});

export const profileQuerySchema = z.object({
  profileId: z.string().uuid(),
});

export type CreatePlaybackSessionInput = z.infer<typeof createPlaybackSessionSchema>;
export type UpdateProgressInput = z.infer<typeof updateProgressSchema>;
