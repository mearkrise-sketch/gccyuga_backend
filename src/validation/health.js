import { z } from '../openapi/zod.js';

export const HealthResponseSchema = z
  .object({
    ok: z.boolean().openapi({ example: true }),
    db: z.enum(['up', 'down']).openapi({ example: 'up' }),
    redis: z.enum(['up', 'down']).openapi({ example: 'up' }),
    version: z.string().openapi({ example: '0.1.0' }),
    fixtureVersion: z.string().openapi({ example: '1.0.0' }),
  })
  .openapi('HealthResponse');

export const ErrorResponseSchema = z
  .object({
    error: z.object({
      code: z.string().openapi({ example: 'NOT_FOUND' }),
      message: z.string().openapi({ example: 'Resource not found' }),
      details: z.unknown().optional(),
    }),
  })
  .openapi('ErrorResponse');
