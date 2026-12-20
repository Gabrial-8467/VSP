import { z } from 'zod';

export const maturityRatingSchema = z.enum(['G', 'PG', 'PG_13', 'R', 'NC_17']);
export const contentStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);

export const createMovieSchema = z.object({
  title: z.string().min(1).max(255).trim(),
  slug: z.string().min(1).max(255).trim().toLowerCase(),
  synopsis: z.string().min(1).max(5000),
  releaseYear: z.coerce.number().int().min(1888).max(2100),
  maturityRating: maturityRatingSchema.default('PG_13'),
  durationSeconds: z.coerce.number().int().positive(),
  posterUrl: z.string().url().max(512).optional(),
  backdropUrl: z.string().url().max(512).optional(),
  trailerUrl: z.string().url().max(512).optional(),
  genreIds: z.array(z.string().uuid()).optional(),
});

export const createSeriesSchema = z.object({
  title: z.string().min(1).max(255).trim(),
  slug: z.string().min(1).max(255).trim().toLowerCase(),
  synopsis: z.string().min(1).max(5000),
  releaseYear: z.coerce.number().int().min(1888).max(2100),
  maturityRating: maturityRatingSchema.default('PG_13'),
  posterUrl: z.string().url().max(512).optional(),
  backdropUrl: z.string().url().max(512).optional(),
  trailerUrl: z.string().url().max(512).optional(),
  genreIds: z.array(z.string().uuid()).optional(),
});

export const updateContentSchema = z.object({
  title: z.string().min(1).max(255).trim().optional(),
  synopsis: z.string().min(1).max(5000).optional(),
  releaseYear: z.coerce.number().int().min(1888).max(2100).optional(),
  maturityRating: maturityRatingSchema.optional(),
  posterUrl: z.string().url().max(512).nullable().optional(),
  backdropUrl: z.string().url().max(512).nullable().optional(),
  trailerUrl: z.string().url().max(512).nullable().optional(),
  durationSeconds: z.coerce.number().int().positive().optional(),
  genreIds: z.array(z.string().uuid()).optional(),
});

export const createSeasonSchema = z.object({
  seasonNumber: z.coerce.number().int().positive(),
  title: z.string().min(1).max(255).trim(),
  synopsis: z.string().max(5000).optional(),
  releaseYear: z.coerce.number().int().min(1888).max(2100).optional(),
});

export const createEpisodeSchema = z.object({
  episodeNumber: z.coerce.number().int().positive(),
  title: z.string().min(1).max(255).trim(),
  synopsis: z.string().max(5000).optional(),
  durationSeconds: z.coerce.number().int().positive(),
  releaseDate: z.string().datetime().optional(),
});

export const listCatalogQuerySchema = z.object({
  type: z.enum(['MOVIE', 'SERIES']).optional(),
  genre: z.string().optional(),
  maturityRating: maturityRatingSchema.optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateMovieInput = z.infer<typeof createMovieSchema>;
export type CreateSeriesInput = z.infer<typeof createSeriesSchema>;
export type UpdateContentInput = z.infer<typeof updateContentSchema>;
export type CreateSeasonInput = z.infer<typeof createSeasonSchema>;
export type CreateEpisodeInput = z.infer<typeof createEpisodeSchema>;
export type ListCatalogQuery = z.infer<typeof listCatalogQuerySchema>;
