import { timingSafeEqual } from 'node:crypto';
import * as usersRepository from '../repositories/usersRepository.js';
import {
  CSRF_HEADER,
  IDLE_MS,
  clearAuthCookies,
  readCsrfCookie,
  readCsrfHeader,
  readSessionId,
} from '../auth/sessionCookie.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

/** Constant-time string compare for CSRF tokens. */
function csrfEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

/**
 * Load admin session; enforce idle 30m and absolute expiry (via SP).
 * Attaches req.adminUser and req.adminSessionId.
 */
export async function requireAdminSession(req, _res, next) {
  try {
    const sessionId = readSessionId(req);
    if (!sessionId) {
      throw new UnauthorizedError('UNAUTHORIZED', 'Sign in required');
    }
    const session = await usersRepository.sessionGet(sessionId);
    if (!session) {
      throw new UnauthorizedError('UNAUTHORIZED', 'Sign in required');
    }

    const lastSeen = new Date(session.lastSeenAt || session.createdAt).getTime();
    if (Number.isFinite(lastSeen) && Date.now() - lastSeen > IDLE_MS) {
      await usersRepository.sessionRevoke(sessionId).catch(() => {});
      throw new UnauthorizedError('SESSION_EXPIRED', 'Session expired');
    }

    await usersRepository.sessionTouch(sessionId);
    req.adminSessionId = sessionId;
    req.adminUser = {
      id: session.userId,
      name: session.name,
      email: session.email,
      role: session.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}

/** Require matching CSRF cookie + X-CSRF-Token header (mutating admin routes). */
export function requireCsrf(req, _res, next) {
  try {
    const cookie = readCsrfCookie(req);
    const header = readCsrfHeader(req);
    if (!cookie || !header || !csrfEqual(cookie, header)) {
      throw new ForbiddenError('CSRF', 'Missing or invalid CSRF token');
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  const allowed = new Set(roles.map((r) => String(r).toLowerCase()));
  return (req, _res, next) => {
    try {
      const role = String(req.adminUser?.role || '').toLowerCase();
      if (!allowed.has(role)) {
        throw new ForbiddenError('FORBIDDEN', 'Insufficient role');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Clear cookies when unauthorized responses are about to leave. */
export function clearCookiesOnUnauthorized(err, req, res, next) {
  if (err instanceof UnauthorizedError) {
    clearAuthCookies(res);
  }
  next(err);
}

export { CSRF_HEADER };
