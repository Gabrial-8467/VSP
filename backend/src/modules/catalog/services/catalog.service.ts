import { CatalogRepository } from '../repositories/catalog.repository.js';
import {
  CreateEpisodeInput,
  CreateMovieInput,
  CreateSeasonInput,
  CreateSeriesInput,
  ListCatalogQuery,
  UpdateContentInput,
} from '../schemas/catalog.schemas.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../../common/errors/AppError.js';

export class CatalogService {
  constructor(private readonly catalogRepo: CatalogRepository = new CatalogRepository()) {}

  async listPublished(query: ListCatalogQuery) {
    return this.catalogRepo.listPublished(query);
  }

  async getPublishedById(id: string) {
    const content = await this.catalogRepo.findById(id, false);
    if (!content) {
      throw new NotFoundError('Content not found', 'CONTENT_NOT_FOUND');
    }
    return content;
  }

  async createMovie(input: CreateMovieInput) {
    const existing = await this.catalogRepo.findBySlug(input.slug);
    if (existing) {
      throw new ConflictError('Content with this slug already exists', 'SLUG_EXISTS');
    }
    return this.catalogRepo.createMovie(input);
  }

  async createSeries(input: CreateSeriesInput) {
    const existing = await this.catalogRepo.findBySlug(input.slug);
    if (existing) {
      throw new ConflictError('Content with this slug already exists', 'SLUG_EXISTS');
    }
    return this.catalogRepo.createSeries(input);
  }

  async updateContent(id: string, input: UpdateContentInput) {
    const existing = await this.catalogRepo.findById(id, true);
    if (!existing) {
      throw new NotFoundError('Content not found', 'CONTENT_NOT_FOUND');
    }
    return this.catalogRepo.updateContent(id, input);
  }

  async publishContent(id: string) {
    const existing = await this.catalogRepo.findById(id, true);
    if (!existing) {
      throw new NotFoundError('Content not found', 'CONTENT_NOT_FOUND');
    }
    return this.catalogRepo.updateStatus(id, 'PUBLISHED');
  }

  async unpublishContent(id: string) {
    const existing = await this.catalogRepo.findById(id, true);
    if (!existing) {
      throw new NotFoundError('Content not found', 'CONTENT_NOT_FOUND');
    }
    return this.catalogRepo.updateStatus(id, 'DRAFT');
  }

  async archiveContent(id: string) {
    const existing = await this.catalogRepo.findById(id, true);
    if (!existing) {
      throw new NotFoundError('Content not found', 'CONTENT_NOT_FOUND');
    }
    return this.catalogRepo.updateStatus(id, 'ARCHIVED');
  }

  async addSeason(seriesId: string, input: CreateSeasonInput) {
    const existing = await this.catalogRepo.findById(seriesId, true);
    if (!existing || existing.type !== 'SERIES') {
      throw new BadRequestError('Valid series ID is required', [], 'INVALID_SERIES');
    }
    return this.catalogRepo.createSeason(seriesId, input);
  }

  async addEpisode(seasonId: string, input: CreateEpisodeInput) {
    const season = await this.catalogRepo.findSeasonById(seasonId);
    if (!season) {
      throw new NotFoundError('Season not found', 'SEASON_NOT_FOUND');
    }
    return this.catalogRepo.createEpisode(seasonId, input);
  }
}
