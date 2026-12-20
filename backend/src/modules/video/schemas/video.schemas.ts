import { z } from 'zod';

const ALLOWED_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/x-matroska',
  'video/webm',
] as const;

export const createUploadSessionSchema = z.object({
  contentId: z.string().uuid().optional(),
  episodeId: z.string().uuid().optional(),
  fileName: z.string().min(1).max(255),
  mimeType: z.enum(ALLOWED_VIDEO_MIME_TYPES),
  expectedSizeBytes: z.coerce
    .number()
    .int()
    .positive()
    .max(20 * 1024 * 1024 * 1024, 'Max file size is 20GB'),
});

export type CreateUploadSessionInput = z.infer<typeof createUploadSessionSchema>;
