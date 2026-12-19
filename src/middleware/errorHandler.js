import { ZodError } from 'zod';
import { config } from '../config.js';
import { isAppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(_req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Resource not found',
    },
  });
}

export function errorHandler(err, req, res, _next) {
  const requestId = req.requestId;

  if (isAppError(err)) {
    if (err.status >= 500) {
      logger.error({ err, requestId }, err.message);
    } else {
      logger.warn({ err, requestId }, err.message);
    }
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.flatten(),
      },
    });
    return;
  }

  // Multer upload limits / fileFilter
  if (err?.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'File exceeds the 15 MB upload limit',
      },
    });
    return;
  }
  if (typeof err?.message === 'string' && err.message.startsWith('TEMPLATE_TYPE:')) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: err.message.replace(/^TEMPLATE_TYPE:\s*/, ''),
      },
    });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body exceeds the 1 MB limit',
      },
    });
    return;
  }

  logger.error({ err, requestId }, 'Unhandled error');

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: config.isDev ? err.message || 'Internal server error' : 'Internal server error',
      ...(config.isDev && err.stack ? { details: { stack: err.stack } } : {}),
    },
  });
}
