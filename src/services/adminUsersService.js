import * as usersRepository from '../repositories/usersRepository.js';
import * as systemRepository from '../repositories/systemRepository.js';
import { ValidationError } from '../utils/errors.js';
import { isValidEmail } from '../utils/domain.js';
import { createAndSendInvite } from './adminAuthService.js';

function clientIp(req) {
  return req.ip || req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || null;
}

function presentUser(u, selfId) {
  let authenticator = 'pending';
  if (u.totpEnabled) authenticator = 'set';
  else if (u.passwordHash) authenticator = 'reset';
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    active: !!u.active,
    authenticator,
    lastSignInAt: u.lastSignInAt || null,
    createdAt: u.createdAt,
    isYou: u.id === selfId,
  };
}

export async function listUsers(req) {
  const rows = await usersRepository.list();
  // list SP omits password_hash — refetch lightly via get for authenticator state
  const out = [];
  for (const r of rows) {
    const full = await usersRepository.get(r.id);
    out.push(presentUser(full || r, req.adminUser.id));
  }
  return { users: out };
}

export async function createUser(req, body) {
  const name = String(body.name || '').trim();
  const email = String(body.email || '')
    .trim()
    .toLowerCase();
  const role = String(body.role || 'member').toLowerCase();
  if (!name) throw new ValidationError('VALIDATION_ERROR', 'Enter a full name');
  if (!isValidEmail(email)) throw new ValidationError('VALIDATION_ERROR', 'Enter a valid work email');
  if (!['admin', 'member'].includes(role)) {
    throw new ValidationError('VALIDATION_ERROR', 'Role must be admin or member');
  }
  const user = await usersRepository.create(name, email, role, req.adminUser.id);
  await createAndSendInvite(user, req.adminUser.id, req);
  return presentUser(await usersRepository.get(user.id), req.adminUser.id);
}

export async function patchUser(req, id, body) {
  if (body.role != null) {
    await usersRepository.setRole(id, String(body.role).toLowerCase(), req.adminUser.id);
  }
  if (body.active != null) {
    await usersRepository.setActive(id, !!body.active, req.adminUser.id);
  }
  await systemRepository.auditAdd(
    req.adminUser.id,
    'user.patch',
    'user',
    id,
    clientIp(req),
    { role: body.role, active: body.active },
  );
  return presentUser(await usersRepository.get(id), req.adminUser.id);
}

export async function resendInvite(req, id) {
  const user = await usersRepository.get(id);
  if (!user) throw new ValidationError('USER_NOT_FOUND', 'User not found');
  if (user.totpEnabled && user.passwordHash) {
    throw new ValidationError('VALIDATION_ERROR', 'User has already completed setup');
  }
  await createAndSendInvite(user, req.adminUser.id, req);
  return { ok: true };
}

export async function resetAuthenticator(req, id) {
  await usersRepository.resetAuthenticator(id, req.adminUser.id);
  // SP audits without IP; add IP for the audit NFR.
  await systemRepository.auditAdd(
    req.adminUser.id,
    'user.reset_authenticator',
    'user',
    id,
    clientIp(req),
    null,
  );
  return { ok: true };
}
