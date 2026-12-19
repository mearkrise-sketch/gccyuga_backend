import { Router } from 'express';
import * as ctrl from '../controllers/assessmentsController.js';
import { requireAssessmentAccess } from '../middleware/assessmentAccess.js';
import {
  assessmentRequestLimiter,
  createAssessmentLimiter,
  publicApiLimiter,
} from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  AssessmentIdParamsSchema,
  CallDetailsBodySchema,
  CreateAssessmentBodySchema,
  CreateLeadBodySchema,
  InterestsBodySchema,
  LeadIdParamsSchema,
  UpdateModelBodySchema,
  UpdateProfileBodySchema,
} from '../validation/assessments.js';

const router = Router();

router.post(
  '/',
  createAssessmentLimiter,
  validate({ body: CreateAssessmentBodySchema }),
  ctrl.create,
);

router.get(
  '/:id/progress',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema }),
  requireAssessmentAccess,
  ctrl.searchProgress,
);

router.get(
  '/:id',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema }),
  requireAssessmentAccess,
  ctrl.getOne,
);

router.get(
  '/:id/profile',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema }),
  requireAssessmentAccess,
  ctrl.getProfile,
);

router.put(
  '/:id/profile',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema, body: UpdateProfileBodySchema }),
  requireAssessmentAccess,
  ctrl.putProfile,
);

router.put(
  '/:id/interests',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema, body: InterestsBodySchema }),
  requireAssessmentAccess,
  ctrl.putInterests,
);

router.get(
  '/:id/model',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema }),
  requireAssessmentAccess,
  ctrl.getModel,
);

router.put(
  '/:id/model',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema, body: UpdateModelBodySchema }),
  requireAssessmentAccess,
  ctrl.putModel,
);

router.post(
  '/:id/model/reset',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema }),
  requireAssessmentAccess,
  ctrl.resetModel,
);

router.post(
  '/:id/generate',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema }),
  requireAssessmentAccess,
  ctrl.generate,
);

router.get(
  '/:id/generate/progress',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema }),
  requireAssessmentAccess,
  ctrl.generateProgress,
);

router.post(
  '/:id/lead',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema, body: CreateLeadBodySchema }),
  requireAssessmentAccess,
  ctrl.createLead,
);

router.get(
  '/:id/summary',
  assessmentRequestLimiter,
  validate({ params: AssessmentIdParamsSchema }),
  requireAssessmentAccess,
  ctrl.getSummary,
);

export const leadsRouter = Router();

leadsRouter.put(
  '/:leadId/call',
  publicApiLimiter,
  validate({ params: LeadIdParamsSchema, body: CallDetailsBodySchema }),
  ctrl.setCall,
);

leadsRouter.post(
  '/:leadId/request-report',
  publicApiLimiter,
  validate({ params: LeadIdParamsSchema }),
  ctrl.requestReport,
);

export default router;
