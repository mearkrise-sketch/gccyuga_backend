import * as usersRepository from '../repositories/usersRepository.js';
import * as systemRepository from '../repositories/systemRepository.js';
import { encryptSecret, decryptSecret } from '../utils/crypto.js';
import { UnauthorizedError, ValidationError } from '../utils/errors.js';
import { isPasswordValid, passwordValidationMessage } from '../auth/password.js';
import { hashPassword, verifyPassword } from '../auth/passwordsHash.js';
import {
  ABSOLUTE_MS,
  newCsrfToken,
  newSessionId,
  setCsrfCookie,
  setSessionCookie,
  clearAuthCookies,
} from '../auth/sessionCookie.js';
import {
  generateRecoveryCodes,
  hashRecoveryCode,
  hashToken,
  newTotpSecret,
  randomToken,
  totpQrDataUrl,
  verifyTotp,
} from '../auth/totp.js';
import { sendInviteEmail, sendPasswordResetEmail } from './mailService.js';

const GENERIC_AUTH = 'Invalid email, password or authenticator code';

function clientIp(req) {
  return req.ip || req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || null;
}

function isLocked(user) {
  if (!user?.lockedUntil) return false;
  return new Date(user.lockedUntil).getTime() > Date.now();
}

async function createSession(res, req, userId) {
  const sessionId = newSessionId();
  const csrf = newCsrfToken();
  const expires = new Date(Date.now() + ABSOLUTE_MS);
  await usersRepository.sessionCreate(
    sessionId,
    userId,
    expires,
    clientIp(req),
    req.get('user-agent') || null,
  );
  setSessionCookie(res, sessionId);
  setCsrfCookie(res, csrf);
  return { sessionId, csrf };
}

export async function signIn(req, res, body) {
  const email = String(body.email || '')
    .trim()
    .toLowerCase();
  const password = body.password;
  const code = String(body.code || '').trim();

  if (!email || !password || !code) {
    throw new ValidationError('VALIDATION_ERROR', GENERIC_AUTH);
  }

  const user = await usersRepository.getByEmail(email);
  const fail = async (userId) => {
    if (userId) {
      try {
        await usersRepository.loginFailure(userId);
      } catch {
        /* ignore */
      }
      await systemRepository
        .auditAdd(userId, 'auth.sign_in_failed', 'user', userId, clientIp(req), null)
        .catch(() => {});
    }
    throw new UnauthorizedError('AUTH_FAILED', GENERIC_AUTH);
  };

  if (!user || !user.active || !user.passwordHash || !user.totpEnabled) {
    await fail(user?.id);
  }
  if (isLocked(user)) {
    await systemRepository
      .auditAdd(user.id, 'auth.locked', 'user', user.id, clientIp(req), null)
      .catch(() => {});
    throw new UnauthorizedError('AUTH_FAILED', GENERIC_AUTH);
  }

  const pwOk = await verifyPassword(user.passwordHash, password);
  if (!pwOk) await fail(user.id);

  // Recovery code (XXXX-XXXX) or TOTP
  const looksRecovery = /^[A-Za-z0-9]{4}-?[A-Za-z0-9]{4}$/.test(code) && !/^\d{6}$/.test(code);
  if (looksRecovery) {
    const hash = hashRecoveryCode(code);
    try {
      await usersRepository.recoveryCodeUse(user.id, hash);
    } catch {
      await fail(user.id);
    }
  } else {
    let secret;
    try {
      secret = decryptSecret(user.totpSecretEnc);
    } catch {
      secret = null;
    }
    if (!secret) await fail(user.id);
    const checked = verifyTotp(secret, code);
    if (!checked.ok) await fail(user.id);
    try {
      await usersRepository.totpMarkUsed(user.id, checked.timeStep);
    } catch (err) {
      if (err?.code === 'TOTP_REUSED') await fail(user.id);
      throw err;
    }
  }

  await usersRepository.loginSuccess(user.id);
  const { csrf } = await createSession(res, req, user.id);
  await systemRepository.auditAdd(user.id, 'auth.sign_in', 'user', user.id, clientIp(req), null);

  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    csrf,
  };
}

export async function signOut(req, res) {
  if (req.adminSessionId) {
    await usersRepository.sessionRevoke(req.adminSessionId).catch(() => {});
  }
  if (req.adminUser?.id) {
    await systemRepository.auditAdd(
      req.adminUser.id,
      'auth.sign_out',
      'user',
      req.adminUser.id,
      clientIp(req),
      null,
    );
  }
  clearAuthCookies(res);
  return { ok: true };
}

export async function getSession(req) {
  return {
    user: {
      id: req.adminUser.id,
      name: req.adminUser.name,
      email: req.adminUser.email,
      role: req.adminUser.role,
    },
  };
}

export async function forgotPassword(req, body) {
  const email = String(body.email || '')
    .trim()
    .toLowerCase();
  // Always 200
  if (!email) return { ok: true };
  const user = await usersRepository.getByEmail(email);
  if (user?.active && user.passwordHash) {
    const token = randomToken();
    const expires = new Date(Date.now() + 60 * 60 * 1000);
    await usersRepository.passwordResetCreate(user.id, hashToken(token), expires);
    await sendPasswordResetEmail({ to: user.email, token });
    await systemRepository.auditAdd(user.id, 'auth.forgot_password', 'user', user.id, clientIp(req), null);
  }
  return { ok: true };
}

export async function resetPassword(req, body) {
  const token = String(body.token || '');
  const password = body.password;
  const msg = passwordValidationMessage(password);
  if (msg) throw new ValidationError('VALIDATION_ERROR', msg);
  if (body.passwordConfirm != null && body.passwordConfirm !== password) {
    throw new ValidationError('VALIDATION_ERROR', 'Passwords do not match');
  }
  let row;
  try {
    row = await usersRepository.passwordResetGetValid(hashToken(token));
  } catch {
    throw new ValidationError('RESET_INVALID', 'Reset link is invalid or expired');
  }
  if (!row) throw new ValidationError('RESET_INVALID', 'Reset link is invalid or expired');
  const hash = await hashPassword(password);
  await usersRepository.setPassword(row.userId, hash);
  await usersRepository.passwordResetUse(row.id);
  await usersRepository.sessionRevokeAll(row.userId);
  await systemRepository.auditAdd(row.userId, 'auth.reset_password', 'user', row.userId, clientIp(req), null);
  return { ok: true };
}

async function loadInvite(token) {
  const row = await usersRepository.inviteGetValid(hashToken(token));
  if (!row) throw new ValidationError('INVITE_INVALID', 'Invite not found or expired');
  return row;
}

export async function getInvite(_req, token) {
  const invite = await loadInvite(token);
  return {
    email: invite.email,
    name: invite.name,
    role: invite.role,
    expiresAt: invite.expiresAt,
  };
}

export async function inviteSetPassword(req, token, body) {
  const invite = await loadInvite(token);
  const password = body.password;
  const msg = passwordValidationMessage(password);
  if (msg) throw new ValidationError('VALIDATION_ERROR', msg);
  if (body.passwordConfirm != null && body.passwordConfirm !== password) {
    throw new ValidationError('VALIDATION_ERROR', 'Passwords do not match');
  }
  const hash = await hashPassword(password);
  await usersRepository.setPassword(invite.userId, hash);
  await systemRepository.auditAdd(
    invite.userId,
    'auth.invite_password',
    'user',
    invite.userId,
    clientIp(req),
    null,
  );
  return { ok: true };
}

export async function inviteTotp(req, token) {
  const invite = await loadInvite(token);
  const user = await usersRepository.get(invite.userId);
  let secret = null;
  if (user.totpSecretEnc) {
    try {
      secret = decryptSecret(user.totpSecretEnc);
    } catch {
      secret = null;
    }
  }
  if (!secret) {
    secret = newTotpSecret();
    await usersRepository.setTotp(invite.userId, encryptSecret(secret), false);
  }
  const { uri, dataUrl } = await totpQrDataUrl(invite.email, secret);
  return {
    qrDataUrl: dataUrl,
    manualKey: secret,
    otpauthUrl: uri,
  };
}

export async function inviteVerifyTotp(req, token, body) {
  const invite = await loadInvite(token);
  const user = await usersRepository.get(invite.userId);
  if (!user.totpSecretEnc) {
    throw new ValidationError('VALIDATION_ERROR', 'Set up authenticator first');
  }
  const secret = decryptSecret(user.totpSecretEnc);
  const checked = verifyTotp(secret, body.code);
  if (!checked.ok) {
    throw new ValidationError('VALIDATION_ERROR', 'Enter the 6-digit code from your authenticator app');
  }
  await usersRepository.setTotp(invite.userId, user.totpSecretEnc, true);
  try {
    await usersRepository.totpMarkUsed(invite.userId, checked.timeStep);
  } catch {
    /* first use may race; ok */
  }
  await systemRepository.auditAdd(
    invite.userId,
    'auth.invite_totp_verified',
    'user',
    invite.userId,
    clientIp(req),
    null,
  );
  return { ok: true };
}

export async function inviteRecoveryCodes(req, token) {
  const invite = await loadInvite(token);
  const user = await usersRepository.get(invite.userId);
  if (!user.totpEnabled) {
    throw new ValidationError('VALIDATION_ERROR', 'Verify authenticator first');
  }
  const { codes, hashes } = generateRecoveryCodes(10);
  await usersRepository.recoveryCodesReplace(invite.userId, hashes);
  await systemRepository.auditAdd(
    invite.userId,
    'auth.invite_recovery_codes',
    'user',
    invite.userId,
    clientIp(req),
    null,
  );
  return { codes };
}

export async function inviteFinish(req, res, token) {
  const invite = await loadInvite(token);
  const user = await usersRepository.get(invite.userId);
  if (!user.passwordHash || !user.totpEnabled) {
    throw new ValidationError('VALIDATION_ERROR', 'Complete password and authenticator setup first');
  }
  // Ensure recovery codes exist
  // (caller should have generated them; we don't re-check count here)
  await usersRepository.inviteUse(invite.id);
  const { csrf } = await createSession(res, req, user.id);
  await systemRepository.auditAdd(
    user.id,
    'auth.invite_finish',
    'user',
    user.id,
    clientIp(req),
    null,
  );
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    csrf,
  };
}

/** Create invite token for a user (used by users service). */
export async function createAndSendInvite(user, byUserId, req) {
  const token = randomToken();
  const expires = new Date(Date.now() + 72 * 60 * 60 * 1000);
  await usersRepository.inviteCreate(user.id, hashToken(token), expires);
  await sendInviteEmail({ to: user.email, name: user.name, token });
  if (byUserId) {
    await systemRepository.auditAdd(
      byUserId,
      'user.invite_sent',
      'user',
      user.id,
      clientIp(req),
      null,
    );
  }
  return token;
}

// Clean up the messy signIn audit - rewrite signIn more cleanly
export { isPasswordValid, GENERIC_AUTH };
