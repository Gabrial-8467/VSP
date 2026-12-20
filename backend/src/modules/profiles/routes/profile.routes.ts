import { Router } from 'express';
import { ProfileController } from '../controllers/profile.controller.js';
import { authenticate } from '../../identity/middleware/auth.middleware.js';

const router = Router();
const controller = new ProfileController();

router.use(authenticate);

router.get('/', controller.list);
router.post('/', controller.create);
router.get('/:profileId', controller.getOne);
router.patch('/:profileId', controller.update);
router.delete('/:profileId', controller.remove);
router.put('/:profileId/pin', controller.setPin);
router.post('/:profileId/pin/verify', controller.verifyPin);

export const profileRouter = router;
