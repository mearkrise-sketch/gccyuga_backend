import { randomBytes } from 'node:crypto';

export const SESSION_COOKIE = 'gy_admin_session';
export const CSRF_COOKIE = 'gy_csrf';
export const CSRF_HEADER = 'x-csrf-token';

export const IDLE_MS = 30 * 60 * 1000;
export const ABSOLUTE_MS = 12 * 60 * 60 * 1000;

export function newSessionId() {
  return randomBytes(32).toString('base64url');
}

export function newCsrfToken() {
  return randomBytes(24).toString('base64url');
}

/**
 * @param {import('express').Response} res
 * @param {string} sessionId
 */
export function setSessionCookie(res, sessionId) {
  res.cookie(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    signed: true,
    maxAge: ABSOLUTE_MS,
    path: '/api/admin',
  });
}

/**
 * @param {import('express').Response} res
 * @param {string} csrf
 */
export function setCsrfCookie(res, csrf) {
  res.cookie(CSRF_COOKIE, csrf, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    signed: false,
    maxAge: ABSOLUTE_MS,
    path: '/api/admin',
  });
}

/**
 * @param {import('express').Response} res
 */
export function clearAuthCookies(res) {
  res.clearCookie(SESSION_COOKIE, { path: '/api/admin' });
  res.clearCookie(CSRF_COOKIE, { path: '/api/admin' });
}

export function readSessionId(req) {
  return req.signedCookies?.[SESSION_COOKIE] || undefined;
}

export function readCsrfCookie(req) {
  return req.cookies?.[CSRF_COOKIE] || undefined;
}

export function readCsrfHeader(req) {
  const h = req.get(CSRF_HEADER) || req.get('X-CSRF-Token');
  return h ? String(h) : undefined;
}
