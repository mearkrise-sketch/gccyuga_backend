import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { ErrorResponseSchema, HealthResponseSchema } from '../validation/health.js';
import { DefaultsCurrentResponseSchema } from '../validation/defaults.js';

export const registry = new OpenAPIRegistry();

registry.register('HealthResponse', HealthResponseSchema);
registry.register('ErrorResponse', ErrorResponseSchema);
registry.register('DefaultsCurrentResponse', DefaultsCurrentResponseSchema);

registry.registerPath({
  method: 'get',
  path: '/api/health',
  tags: ['System'],
  summary: 'Service health check',
  description:
    'Reports API process status plus MySQL and Redis connectivity. Does not require authentication.',
  responses: {
    200: {
      description: 'Health status',
      content: {
        'application/json': {
          schema: HealthResponseSchema,
          example: {
            ok: true,
            db: 'up',
            redis: 'up',
            version: '0.1.0',
            fixtureVersion: '1.0.0',
          },
        },
      },
    },
    500: {
      description: 'Unexpected error',
      content: {
        'application/json': {
          schema: ErrorResponseSchema,
        },
      },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/defaults/current',
  tags: ['Defaults'],
  summary: 'Current versioned sector defaults',
  description:
    'Returns the latest defaults version (functions, domain mix, countries, shift rules and coverage add-ons) for the frontend live preview.',
  responses: {
    200: {
      description: 'Current defaults',
      content: {
        'application/json': {
          schema: DefaultsCurrentResponseSchema,
        },
      },
    },
    404: {
      description: 'No defaults version',
      content: {
        'application/json': {
          schema: ErrorResponseSchema,
        },
      },
    },
  },
});
