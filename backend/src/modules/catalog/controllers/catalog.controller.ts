import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { CatalogService } from '../services/catalog.service.js';
import {
  createEpisodeSchema,
  createMovieSchema,
  createSeasonSchema,
  createSeriesSchema,
  listCatalogQuerySchema,
  updateContentSchema,
} from '../schemas/catalog.schemas.js';
import { sendSuccess } from '../../../common/utils/response.js';

const uuidSchema = z.string().uuid('Invalid ID format');

export class CatalogController {
  constructor(private readonly catalogService: CatalogService = new CatalogService()) {}

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = listCatalogQuerySchema.parse(req.query);
      const result = await this.catalogService.listPublished(query);
      sendSuccess(res, result.items, 200, {
        total: result.total,
        page: result.page,
        limit: result.limit,
      });
    } catch (err) {
      next(err);
    }
  };

  getOne = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = uuidSchema.parse(req.params.contentId);
      const content = await this.catalogService.getPublishedById(id);
      sendSuccess(res, content);
    } catch (err) {
      next(err);
    }
  };

  createMovie = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createMovieSchema.parse(req.body);
      const movie = await this.catalogService.createMovie(input);
      sendSuccess(res, movie, 201);
    } catch (err) {
      next(err);
    }
  };

  createSeries = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = createSeriesSchema.parse(req.body);
      const series = await this.catalogService.createSeries(input);
      sendSuccess(res, series, 201);
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = uuidSchema.parse(req.params.contentId);
      const input = updateContentSchema.parse(req.body);
      const updated = await this.catalogService.updateContent(id, input);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  };

  publish = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = uuidSchema.parse(req.params.contentId);
      const updated = await this.catalogService.publishContent(id);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  };

  unpublish = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = uuidSchema.parse(req.params.contentId);
      const updated = await this.catalogService.unpublishContent(id);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  };

  archive = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = uuidSchema.parse(req.params.contentId);
      const updated = await this.catalogService.archiveContent(id);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  };

  addSeason = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const seriesId = uuidSchema.parse(req.params.seriesId);
      const input = createSeasonSchema.parse(req.body);
      const season = await this.catalogService.addSeason(seriesId, input);
      sendSuccess(res, season, 201);
    } catch (err) {
      next(err);
    }
  };

  addEpisode = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const seasonId = uuidSchema.parse(req.params.seasonId);
      const input = createEpisodeSchema.parse(req.body);
      const episode = await this.catalogService.addEpisode(seasonId, input);
      sendSuccess(res, episode, 201);
    } catch (err) {
      next(err);
    }
  };
}
