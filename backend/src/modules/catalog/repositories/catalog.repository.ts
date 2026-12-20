import { ContentStatus, Prisma } from '@prisma/client';
import { prisma } from '../../../infrastructure/database/prisma.js';
import {
  CreateEpisodeInput,
  CreateMovieInput,
  CreateSeasonInput,
  CreateSeriesInput,
  ListCatalogQuery,
  UpdateContentInput,
} from '../schemas/catalog.schemas.js';

export class CatalogRepository {
  async listPublished(query: ListCatalogQuery) {
    const where: Prisma.ContentWhereInput = {
      status: 'PUBLISHED',
      deletedAt: null,
      ...(query.type ? { type: query.type } : {}),
      ...(query.maturityRating ? { maturityRating: query.maturityRating } : {}),
      ...(query.genre
        ? {
            genres: {
              some: {
                genre: { slug: query.genre },
              },
            },
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await Promise.all([
      prisma.content.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { publishedAt: 'desc' },
        include: {
          movie: true,
          genres: { include: { genre: true } },
        },
      }),
      prisma.content.count({ where }),
    ]);

    return { items, total, page: query.page, limit: query.limit };
  }

  async findById(id: string, includeUnpublished = false) {
    return prisma.content.findFirst({
      where: {
        id,
        deletedAt: null,
        ...(includeUnpublished ? {} : { status: 'PUBLISHED' }),
      },
      include: {
        movie: true,
        series: {
          include: {
            seasons: {
              orderBy: { seasonNumber: 'asc' },
              include: {
                episodes: { orderBy: { episodeNumber: 'asc' } },
              },
            },
          },
        },
        genres: { include: { genre: true } },
        cast: { include: { person: true }, orderBy: { billingOrder: 'asc' } },
        crew: { include: { person: true } },
      },
    });
  }

  async findBySlug(slug: string) {
    return prisma.content.findUnique({ where: { slug } });
  }

  async createMovie(input: CreateMovieInput) {
    return prisma.content.create({
      data: {
        type: 'MOVIE',
        title: input.title,
        slug: input.slug,
        synopsis: input.synopsis,
        releaseYear: input.releaseYear,
        maturityRating: input.maturityRating,
        posterUrl: input.posterUrl ?? null,
        backdropUrl: input.backdropUrl ?? null,
        trailerUrl: input.trailerUrl ?? null,
        movie: {
          create: { durationSeconds: input.durationSeconds },
        },
        ...(input.genreIds?.length
          ? {
              genres: {
                create: input.genreIds.map((genreId) => ({ genreId })),
              },
            }
          : {}),
      },
      include: { movie: true, genres: { include: { genre: true } } },
    });
  }

  async createSeries(input: CreateSeriesInput) {
    return prisma.content.create({
      data: {
        type: 'SERIES',
        title: input.title,
        slug: input.slug,
        synopsis: input.synopsis,
        releaseYear: input.releaseYear,
        maturityRating: input.maturityRating,
        posterUrl: input.posterUrl ?? null,
        backdropUrl: input.backdropUrl ?? null,
        trailerUrl: input.trailerUrl ?? null,
        series: { create: {} },
        ...(input.genreIds?.length
          ? {
              genres: {
                create: input.genreIds.map((genreId) => ({ genreId })),
              },
            }
          : {}),
      },
      include: { series: true, genres: { include: { genre: true } } },
    });
  }

  async updateContent(id: string, input: UpdateContentInput) {
    return prisma.$transaction(async (tx) => {
      if (input.genreIds !== undefined) {
        await tx.contentGenre.deleteMany({ where: { contentId: id } });
        if (input.genreIds.length > 0) {
          await tx.contentGenre.createMany({
            data: input.genreIds.map((genreId) => ({ contentId: id, genreId })),
          });
        }
      }

      if (input.durationSeconds !== undefined) {
        await tx.movie.updateMany({
          where: { contentId: id },
          data: { durationSeconds: input.durationSeconds },
        });
      }

      return tx.content.update({
        where: { id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.synopsis !== undefined ? { synopsis: input.synopsis } : {}),
          ...(input.releaseYear !== undefined ? { releaseYear: input.releaseYear } : {}),
          ...(input.maturityRating !== undefined ? { maturityRating: input.maturityRating } : {}),
          ...(input.posterUrl !== undefined ? { posterUrl: input.posterUrl } : {}),
          ...(input.backdropUrl !== undefined ? { backdropUrl: input.backdropUrl } : {}),
          ...(input.trailerUrl !== undefined ? { trailerUrl: input.trailerUrl } : {}),
        },
        include: { movie: true, series: true, genres: { include: { genre: true } } },
      });
    });
  }

  async updateStatus(id: string, status: ContentStatus) {
    return prisma.content.update({
      where: { id },
      data: {
        status,
        publishedAt: status === 'PUBLISHED' ? new Date() : undefined,
        deletedAt: status === 'ARCHIVED' ? new Date() : null,
      },
    });
  }

  async createSeason(seriesId: string, input: CreateSeasonInput) {
    return prisma.season.create({
      data: {
        seriesId,
        seasonNumber: input.seasonNumber,
        title: input.title,
        synopsis: input.synopsis ?? null,
        releaseYear: input.releaseYear ?? null,
      },
    });
  }

  async findSeasonById(seasonId: string) {
    return prisma.season.findUnique({ where: { id: seasonId } });
  }

  async createEpisode(seasonId: string, input: CreateEpisodeInput) {
    return prisma.episode.create({
      data: {
        seasonId,
        episodeNumber: input.episodeNumber,
        title: input.title,
        synopsis: input.synopsis ?? null,
        durationSeconds: input.durationSeconds,
        releaseDate: input.releaseDate ? new Date(input.releaseDate) : null,
      },
    });
  }
}
