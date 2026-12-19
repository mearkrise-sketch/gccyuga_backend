import { ForbiddenError, ValidationError } from '../utils/errors.js';
import { readAssessmentCookie } from '../auth/assessmentCookie.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Require a valid assessment id param and matching signed gy_assessment cookie.
 */
export function requireAssessmentAccess(req, _res, next) {
  const id = req.params.id || req.params.assessmentId;
  if (!id || !UUID_RE.test(id)) {
    next(new ValidationError('VALIDATION_ERROR', 'Invalid assessment id'));
    return;
  }
  const cookieId = readAssessmentCookie(req);
  if (!cookieId || cookieId !== id) {
    next(new ForbiddenError('FORBIDDEN', 'Assessment access denied'));
    return;
  }
  req.assessmentId = id;
  next();
}
