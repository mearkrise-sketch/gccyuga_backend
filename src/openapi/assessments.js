import { registry } from './registry.js';
import {
  AssessmentIdParamsSchema,
  AssessmentSummarySchema,
  CallDetailsBodySchema,
  CreateAssessmentBodySchema,
  CreateAssessmentResponseSchema,
  CreateLeadBodySchema,
  CreateLeadResponseSchema,
  ErrorResponseSchema,
  GenerateResponseSchema,
  InterestsBodySchema,
  LeadIdParamsSchema,
  ProfileResponseSchema,
  SummaryResponseSchema,
  UpdateModelBodySchema,
  UpdateModelResponseSchema,
  UpdateProfileBodySchema,
} from '../validation/assessments.js';

function json(schema, example) {
  return {
    content: {
      'application/json': {
        schema,
        ...(example ? { example } : {}),
      },
    },
  };
}

const errors = {
  400: { description: 'Validation error', ...json(ErrorResponseSchema) },
  403: { description: 'Forbidden — assessment cookie mismatch', ...json(ErrorResponseSchema) },
  404: { description: 'Not found', ...json(ErrorResponseSchema) },
  429: { description: 'Rate limited', ...json(ErrorResponseSchema) },
};

registry.registerPath({
  method: 'post',
  path: '/api/assessments',
  tags: ['Assessments'],
  summary: 'Start an assessment from a company website',
  request: { body: { content: { 'application/json': { schema: CreateAssessmentBodySchema } } } },
  responses: {
    201: {
      description: 'Assessment created; search job started',
      ...json(CreateAssessmentResponseSchema, {
        id: '8f3a1c2e-4b5d-6a7e-8f90-123456789abc',
        status: 'searching',
      }),
    },
    ...errors,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/assessments/{id}/progress',
  tags: ['Assessments'],
  summary: 'SSE search progress (step, done, error) with replay and heartbeat',
  request: { params: AssessmentIdParamsSchema },
  responses: {
    200: {
      description: 'text/event-stream of step / done / error events',
      content: { 'text/event-stream': { schema: { type: 'string' } } },
    },
    ...errors,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/assessments/{id}',
  tags: ['Assessments'],
  summary: 'Assessment status and company summary',
  request: { params: AssessmentIdParamsSchema },
  responses: { 200: { description: 'Summary', ...json(AssessmentSummarySchema) }, ...errors },
});

registry.registerPath({
  method: 'get',
  path: '/api/assessments/{id}/profile',
  tags: ['Assessments'],
  summary: 'Company profile fields, countries and offshore',
  request: { params: AssessmentIdParamsSchema },
  responses: { 200: { description: 'Profile', ...json(ProfileResponseSchema) }, ...errors },
});

registry.registerPath({
  method: 'put',
  path: '/api/assessments/{id}/profile',
  tags: ['Assessments'],
  summary: 'Save edited profile fields, countries, offshore and coverage',
  request: {
    params: AssessmentIdParamsSchema,
    body: { content: { 'application/json': { schema: UpdateProfileBodySchema } } },
  },
  responses: { 200: { description: 'Updated profile', ...json(ProfileResponseSchema) }, ...errors },
});

registry.registerPath({
  method: 'put',
  path: '/api/assessments/{id}/interests',
  tags: ['Assessments'],
  summary: 'Save visitor interest chips',
  request: {
    params: AssessmentIdParamsSchema,
    body: { content: { 'application/json': { schema: InterestsBodySchema } } },
  },
  responses: {
    200: {
      description: 'Saved',
      ...json(InterestsBodySchema),
    },
    ...errors,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/assessments/{id}/model',
  tags: ['Assessments'],
  summary: 'GCC model settings, inputs, results and totals (calculates on first read)',
  request: { params: AssessmentIdParamsSchema },
  responses: { 200: { description: 'Model', ...json(UpdateModelResponseSchema) }, ...errors },
});

registry.registerPath({
  method: 'put',
  path: '/api/assessments/{id}/model',
  tags: ['Assessments'],
  summary: 'Recalculate and save model with the backend engine',
  request: {
    params: AssessmentIdParamsSchema,
    body: { content: { 'application/json': { schema: UpdateModelBodySchema } } },
  },
  responses: {
    200: { description: 'Recalculated model', ...json(UpdateModelResponseSchema) },
    ...errors,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/assessments/{id}/model/reset',
  tags: ['Assessments'],
  summary: 'Reset model inputs to sector defaults for the current domain',
  request: { params: AssessmentIdParamsSchema },
  responses: {
    200: { description: 'Reset model', ...json(UpdateModelResponseSchema) },
    ...errors,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/assessments/{id}/generate',
  tags: ['Assessments'],
  summary: 'Start summary and detailed report generation job',
  request: { params: AssessmentIdParamsSchema },
  responses: {
    202: { description: 'Report job started', ...json(GenerateResponseSchema) },
    ...errors,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/assessments/{id}/generate/progress',
  tags: ['Assessments'],
  summary: 'SSE report progress (step, summaryReady, done, error)',
  request: { params: AssessmentIdParamsSchema },
  responses: {
    200: {
      description: 'text/event-stream',
      content: { 'text/event-stream': { schema: { type: 'string' } } },
    },
    ...errors,
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/assessments/{id}/lead',
  tags: ['Assessments'],
  summary: 'Capture lead email, consent and outcome choice',
  request: {
    params: AssessmentIdParamsSchema,
    body: { content: { 'application/json': { schema: CreateLeadBodySchema } } },
  },
  responses: {
    201: { description: 'Lead created or updated', ...json(CreateLeadResponseSchema) },
    ...errors,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/assessments/{id}/summary',
  tags: ['Assessments'],
  summary: 'Summary markdown and headline numbers once ready',
  request: { params: AssessmentIdParamsSchema },
  responses: { 200: { description: 'Summary', ...json(SummaryResponseSchema) }, ...errors },
});

registry.registerPath({
  method: 'put',
  path: '/api/leads/{leadId}/call',
  tags: ['Assessments'],
  summary: 'Save call-request details for a lead',
  request: {
    params: LeadIdParamsSchema,
    body: { content: { 'application/json': { schema: CallDetailsBodySchema } } },
  },
  responses: { 200: { description: 'Call details saved', ...json(CallDetailsBodySchema) }, ...errors },
});

registry.registerPath({
  method: 'post',
  path: '/api/leads/{leadId}/request-report',
  tags: ['Assessments'],
  summary: 'Upgrade a summary-only lead to request the detailed report',
  request: { params: LeadIdParamsSchema },
  responses: { 200: { description: 'Lead updated', ...json(CreateLeadResponseSchema) }, ...errors },
});
