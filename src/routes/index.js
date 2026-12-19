import { Router } from 'express';
import healthRouter from './health.js';
import defaultsRouter from './defaults.js';
import assessmentsRouter, { leadsRouter } from './assessments.js';
import adminRouter from './admin.js';

const router = Router();

router.use('/health', healthRouter);
router.use('/defaults', defaultsRouter);
router.use('/assessments', assessmentsRouter);
router.use('/leads', leadsRouter);
router.use('/admin', adminRouter);

export default router;
