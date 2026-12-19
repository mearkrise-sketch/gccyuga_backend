import rateLimit from 'express-rate-limit';

/**
 * Local Playwright / integration runs set E2E_TEST=1.
 * Never active in production — production keeps the hard caps below.
 */
function e2eRelaxed() {
  return process.env.E2E_TEST === '1' && process.env.NODE_ENV !== 'production';
}

const jsonMessage = (message) => ({
  error: {
    code: 'RATE_LIMITED',
    message,
  },
});

/** 10 assessment creates per IP per hour (spec example). */
export const createAssessmentLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  skip: () => e2eRelaxed(),
  message: jsonMessage('Too many assessments from this IP. Try again later.'),
});

/** 120 requests per minute per assessment id. */
export const assessmentRequestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.params.id || req.params.assessmentId || req.ip || 'unknown'),
  validate: { xForwardedForHeader: false },
  skip: () => e2eRelaxed(),
  message: jsonMessage('Too many requests for this assessment. Slow down.'),
});

/** Auth endpoints: 20 / 15 minutes per IP. */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  skip: () => e2eRelaxed(),
  message: jsonMessage('Too many sign-in attempts. Try again later.'),
});

/** Public read/write endpoints (defaults, leads): 60 / minute per IP. */
export const publicApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  skip: () => e2eRelaxed(),
  message: jsonMessage('Too many requests. Try again later.'),
});

/** Invite / recovery steps: 30 / 15 minutes per IP. */
export const inviteAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  skip: () => e2eRelaxed(),
  message: jsonMessage('Too many invite attempts. Try again later.'),
});
