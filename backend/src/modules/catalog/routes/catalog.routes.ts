import { Router } from 'express';
import { CatalogController } from '../controllers/catalog.controller.js';
import { authenticate, requireRoles } from '../../identity/middleware/auth.middleware.js';

const router = Router();
const controller = new CatalogController();

const adminGuard = [authenticate, requireRoles('ADMIN', 'CONTENT_MANAGER', 'SUPER_ADMIN')];

// Public / user-facing catalog routes
router.get('/', controller.list);
router.get('/:contentId', controller.getOne);

// Admin CMS routes
router.post('/movies', ...adminGuard, controller.createMovie);
router.post('/series', ...adminGuard, controller.createSeries);
router.patch('/:contentId', ...adminGuard, controller.update);
router.post('/:contentId/publish', ...adminGuard, controller.publish);
router.post('/:contentId/unpublish', ...adminGuard, controller.unpublish);
router.delete('/:contentId', ...adminGuard, controller.archive);
router.post('/series/:seriesId/seasons', ...adminGuard, controller.addSeason);
router.post('/seasons/:seasonId/episodes', ...adminGuard, controller.addEpisode);

export const catalogRouter = router;
