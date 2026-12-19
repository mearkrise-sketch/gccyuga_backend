import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closePool } from '../src/db/pool.js';
import { resetTestDatabase } from './helpers/db.js';
import { provisionUser, signedInAgent } from './helpers/admin.js';

describe('CSRF double-submit', () => {
  /** @type {Awaited<ReturnType<typeof provisionUser>>} */
  let admin;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await resetTestDatabase();
    admin = await provisionUser({
      name: 'CSRF Admin',
      email: 'csrf-admin@meark.org',
      role: 'admin',
    });
  }, 180_000);

  afterAll(async () => {
    await closePool();
  });

  it('rejects mutating requests with no X-CSRF-Token header', async () => {
    const session = await signedInAgent(admin);
    const res = await session.agent.post('/api/admin/auth/sign-out');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF');
  });

  it('rejects mutating requests with a mismatched CSRF header', async () => {
    const session = await signedInAgent(admin);
    const res = await session.agent
      .post('/api/admin/auth/sign-out')
      .set('X-CSRF-Token', 'definitely-not-the-cookie-value');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF');
  });

  it('rejects mutating requests when header length differs from cookie', async () => {
    const session = await signedInAgent(admin);
    const res = await session.agent
      .post('/api/admin/auth/sign-out')
      .set('X-CSRF-Token', session.csrf.slice(0, Math.max(1, session.csrf.length - 1)));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF');
  });

  it('accepts mutating requests when cookie and header match', async () => {
    const session = await signedInAgent(admin);
    const res = await session.withCsrf(session.agent.post('/api/admin/auth/sign-out'));
    expect(res.status).toBe(200);
  });
});
