import request from 'supertest';
import { createApp } from '../../src/app.js';
import * as usersRepository from '../../src/repositories/usersRepository.js';
import { hashPassword } from '../../src/auth/passwordsHash.js';
import { encryptSecret } from '../../src/utils/crypto.js';
import { currentTotp, generateRecoveryCodes, newTotpSecret } from '../../src/auth/totp.js';

export const TEST_PASSWORD = 'CorrectHorseBattery1!';

/**
 * Provision a fully set-up admin/member user (password + TOTP + recovery codes).
 */
export async function provisionUser({
  name = 'Test Admin',
  email = `admin-${Date.now()}@meark.org`,
  role = 'admin',
  by = null,
} = {}) {
  let user;
  const existing = await usersRepository.getByEmail(email);
  if (existing) {
    user = existing;
  } else {
    const actor = by || (await usersRepository.getByEmail('admin@meark.org'))?.id;
    if (!actor) {
      throw new Error('Seed admin@meark.org missing — cannot provision test user');
    }
    user = await usersRepository.create(name, email, role, actor);
  }

  const secret = newTotpSecret();
  const hash = await hashPassword(TEST_PASSWORD);
  await usersRepository.setPassword(user.id, hash);
  await usersRepository.setTotp(user.id, encryptSecret(secret), true);
  const { hashes } = generateRecoveryCodes(10);
  await usersRepository.recoveryCodesReplace(user.id, hashes);

  return {
    user: await usersRepository.get(user.id),
    secret,
    password: TEST_PASSWORD,
    email,
  };
}

export function agent() {
  return request.agent(createApp());
}

/**
 * Sign in and return agent + csrf header helper.
 * Clears lockout + used TOTP steps so parallel tests in the same 30s window work.
 */
export async function signedInAgent(provisioned) {
  const { getPool } = await import('../../src/db/pool.js');
  const pool = getPool();
  await pool.query(
    'UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?',
    [provisioned.user.id],
  );
  await pool.query('DELETE FROM totp_used WHERE user_id = ?', [provisioned.user.id]);

  const ag = agent();
  const code = currentTotp(provisioned.secret);
  const res = await ag.post('/api/admin/auth/sign-in').send({
    email: provisioned.email,
    password: provisioned.password,
    code,
  });
  if (res.status !== 200) {
    throw new Error(`sign-in failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  const csrf =
    res.body.csrf ||
    res.headers['set-cookie']
      ?.find((c) => c.startsWith('gy_csrf='))
      ?.split(';')[0]
      ?.split('=')[1];
  return {
    agent: ag,
    csrf,
    user: res.body.user,
    withCsrf(req) {
      return req.set('X-CSRF-Token', csrf);
    },
  };
}
