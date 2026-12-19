import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

/**
 * Validate request body / query / params with zod schemas.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(
          new AppError('VALIDATION_ERROR', 'Request validation failed', 400, err.flatten()),
        );
        return;
      }
      next(err);
    }
  };
}
