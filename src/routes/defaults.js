import { Router } from 'express';
import { getCurrentDefaults } from '../controllers/defaultsController.js';
import { publicApiLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.get('/current', publicApiLimiter, getCurrentDefaults);

export default router;
