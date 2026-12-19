export class AppError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} [status=400]
   * @param {unknown} [details]
   */
  constructor(code, message, status = 400, details) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class NotFoundError extends AppError {
  constructor(code = 'NOT_FOUND', message = 'Resource not found', details) {
    super(code, message, 404, details);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(code = 'CONFLICT', message = 'Conflict', details) {
    super(code, message, 409, details);
    this.name = 'ConflictError';
  }
}

export class ForbiddenError extends AppError {
  constructor(code = 'FORBIDDEN', message = 'Forbidden', details) {
    super(code, message, 403, details);
    this.name = 'ForbiddenError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(code = 'UNAUTHORIZED', message = 'Unauthorized', details) {
    super(code, message, 401, details);
    this.name = 'UnauthorizedError';
  }
}

export class ValidationError extends AppError {
  constructor(code = 'VALIDATION_ERROR', message = 'Validation failed', details) {
    super(code, message, 400, details);
    this.name = 'ValidationError';
  }
}

export function isAppError(err) {
  return err instanceof AppError;
}

/**
 * Map SIGNAL SQLSTATE '45000' MESSAGE_TEXT 'CODE: message' to typed errors.
 * @param {unknown} err
 */
export function mapSqlSignalError(err) {
  const sqlMessage = err && typeof err === 'object' && 'sqlMessage' in err ? String(err.sqlMessage) : '';
  const message = sqlMessage || (err instanceof Error ? err.message : String(err));
  const match = message.match(/^([A-Z0-9_]+):\s*(.*)$/s);
  const code = match?.[1] || 'DB_ERROR';
  const text = match?.[2] || message;

  if (
    code.endsWith('_NOT_FOUND') ||
    code === 'NOT_FOUND' ||
    code === 'INVITE_INVALID' ||
    code === 'RESET_INVALID'
  ) {
    return new NotFoundError(code, text);
  }
  if (
    code === 'USER_EXISTS' ||
    code === 'TOTP_REUSED' ||
    code === 'LEAD_EXISTS' ||
    code === 'CONFLICT' ||
    code.endsWith('_EXISTS')
  ) {
    return new ConflictError(code, text);
  }
  if (
    code === 'LAST_ADMIN' ||
    code === 'SELF_DEACTIVATE' ||
    code === 'FORBIDDEN' ||
    code === 'LOCKED'
  ) {
    return new ForbiddenError(code, text);
  }
  if (
    code === 'NO_CHANGE' ||
    code === 'REMARK_REQUIRED' ||
    code === 'VALIDATION_ERROR' ||
    code === 'INVALID_STATUS' ||
    code === 'INVALID_JSON'
  ) {
    return new ValidationError(code, text);
  }
  return new AppError(code, text, 400);
}
