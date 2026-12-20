import { z } from 'zod';

export const deviceInfoSchema = z.object({
  deviceKey: z.string().min(1).max(255),
  deviceName: z.string().min(1).max(120),
  platform: z.enum(['ANDROID', 'IOS', 'WEB', 'TV', 'OTHER']).default('OTHER'),
  osVersion: z.string().max(64).optional(),
  appVersion: z.string().max(64).optional(),
});

export const registerSchema = z.object({
  email: z.string().email().max(255).transform((v) => v.toLowerCase().trim()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
  phone: z.string().min(7).max(32).optional(),
  device: deviceInfoSchema.optional(),
});

export const loginSchema = z.object({
  email: z.string().email().max(255).transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1).max(128),
  device: deviceInfoSchema.optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(1),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email().max(255).transform((v) => v.toLowerCase().trim()),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type DeviceInfoInput = z.infer<typeof deviceInfoSchema>;
