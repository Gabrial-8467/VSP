import { z } from 'zod';

export const createProfileSchema = z.object({
  name: z.string().min(1).max(64).trim(),
  avatarUrl: z.string().url().max(512).optional(),
  isKids: z.boolean().default(false),
  maxMaturityRating: z.enum(['G', 'PG', 'PG-13', 'R', 'NC-17']).optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().min(1).max(64).trim().optional(),
  avatarUrl: z.string().url().max(512).nullable().optional(),
  isKids: z.boolean().optional(),
  preferredLanguage: z.string().min(2).max(16).optional(),
  autoplayNext: z.boolean().optional(),
  autoplayPreviews: z.boolean().optional(),
  subtitlesEnabled: z.boolean().optional(),
  subtitleLanguage: z.string().min(2).max(16).optional(),
  maxMaturityRating: z.enum(['G', 'PG', 'PG-13', 'R', 'NC-17']).optional(),
  allowExplicit: z.boolean().optional(),
});

export const setPinSchema = z.object({
  pin: z.string().regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits'),
});

export const verifyPinSchema = z.object({
  pin: z.string().regex(/^\d{4,6}$/, 'PIN must be 4 to 6 digits'),
});

export type CreateProfileInput = z.infer<typeof createProfileSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
