const COOKIE = 'gy_assessment';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function assessmentCookieName() {
  return COOKIE;
}

/**
 * @param {import('express').Response} res
 * @param {string} assessmentId
 */
export function setAssessmentCookie(res, assessmentId) {
  res.cookie(COOKIE, assessmentId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    signed: true,
    maxAge: MAX_AGE_MS,
    path: '/',
  });
}

/**
 * @param {import('express').Request} req
 * @returns {string | undefined}
 */
export function readAssessmentCookie(req) {
  return req.signedCookies?.[COOKIE] || undefined;
}
