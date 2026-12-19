import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPool, closePool } from '../src/db/pool.js';
import { resetTestDatabase } from './helpers/db.js';
import {
  TEST_PASSWORD,
  agent,
  provisionUser,
  signedInAgent,
} from './helpers/admin.js';
import { currentTotp, hashToken, randomToken } from '../src/auth/totp.js';
import * as usersRepository from '../src/repositories/usersRepository.js';
describe('Admin API', () => {
  /** @type {Awaited<ReturnType<typeof provisionUser>>} */
  let admin;
  /** @type {Awaited<ReturnType<typeof provisionUser>>} */
  let member;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_FIXTURES = '1';
    await resetTestDatabase();
    admin = await provisionUser({
      name: 'Phase6 Admin',
      email: 'phase6-admin@meark.org',
      role: 'admin',
    });
    member = await provisionUser({
      name: 'Phase6 Member',
      email: 'phase6-member@meark.org',
      role: 'member',
    });
  }, 180_000);

  afterAll(async () => {
    await closePool();
  });

  describe('Auth', () => {
    it('signs in, returns session, and signs out', async () => {
      const session = await signedInAgent(admin);
      expect(session.user.email).toBe(admin.email);
      expect(session.csrf).toBeTruthy();

      const me = await session.agent.get('/api/admin/auth/session');
      expect(me.status).toBe(200);
      expect(me.body.user.role).toBe('admin');

      const out = await session.withCsrf(session.agent.post('/api/admin/auth/sign-out'));
      expect(out.status).toBe(200);

      const gone = await session.agent.get('/api/admin/auth/session');
      expect(gone.status).toBe(401);
    });

    it('rejects CSRF-less mutating requests', async () => {
      const session = await signedInAgent(admin);
      const res = await session.agent.post('/api/admin/auth/sign-out');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CSRF');
    });

    it('uses generic errors and locks after 5 failures', async () => {
      const ag = agent();
      let last;
      for (let i = 0; i < 5; i += 1) {
        last = await ag.post('/api/admin/auth/sign-in').send({
          email: admin.email,
          password: 'WrongPassword!!!!1',
          code: '000000',
        });
        expect(last.status).toBe(401);
        expect(last.body.error.message).toMatch(/Invalid email/i);
      }
      // 6th while locked still generic
      last = await ag.post('/api/admin/auth/sign-in').send({
        email: admin.email,
        password: TEST_PASSWORD,
        code: currentTotp(admin.secret),
      });
      expect(last.status).toBe(401);

      // Clear lock for later tests
      const pool = getPool();
      await pool.query(
        'UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE email = ?',
        [admin.email],
      );
    });

    it('enforces idle session expiry', async () => {
      const session = await signedInAgent(admin);
      const pool = getPool();
      await pool.query(
        `UPDATE sessions SET last_seen_at = DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 31 MINUTE)
         WHERE user_id = ? AND revoked_at IS NULL`,
        [admin.user.id],
      );
      const me = await session.agent.get('/api/admin/auth/session');
      expect(me.status).toBe(401);
      expect(me.body.error.code).toMatch(/SESSION_EXPIRED|UNAUTHORIZED/);
    });

    it('forgot-password always returns 200', async () => {
      const ag = agent();
      const res = await ag.post('/api/admin/auth/forgot-password').send({
        email: 'nobody@example.com',
      });
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });

    it('completes invite flow', async () => {
      const seedAdmin = await usersRepository.getByEmail('admin@meark.org');
      const created = await usersRepository.create(
        'Invitee',
        `invitee-${Date.now()}@meark.org`,
        'member',
        seedAdmin.id,
      );
      const token = randomToken();
      await usersRepository.inviteCreate(
        created.id,
        hashToken(token),
        new Date(Date.now() + 72 * 3600 * 1000),
      );

      const ag = agent();
      const check = await ag.get(`/api/admin/auth/invite/${token}`);
      expect(check.status).toBe(200);
      expect(check.body.email).toBe(created.email);

      const pw = await ag.post(`/api/admin/auth/invite/${token}/password`).send({
        password: TEST_PASSWORD,
        passwordConfirm: TEST_PASSWORD,
      });
      expect(pw.status).toBe(200);

      const totp = await ag.post(`/api/admin/auth/invite/${token}/totp`);
      expect(totp.status).toBe(200);
      expect(totp.body.qrDataUrl).toMatch(/^data:image/);
      expect(totp.body.manualKey).toBeTruthy();

      const code = currentTotp(totp.body.manualKey);
      const verify = await ag
        .post(`/api/admin/auth/invite/${token}/verify`)
        .send({ code });
      expect(verify.status).toBe(200);

      const codes = await ag.post(`/api/admin/auth/invite/${token}/recovery-codes`);
      expect(codes.status).toBe(200);
      expect(codes.body.codes).toHaveLength(10);

      const finish = await ag.post(`/api/admin/auth/invite/${token}/finish`);
      expect(finish.status).toBe(200);
      expect(finish.body.user.email).toBe(created.email);
      expect(finish.body.csrf).toBeTruthy();
    });
  });

  describe('Leads + role guards', () => {
    it('lists leads and kpis for members', async () => {
      const session = await signedInAgent(member);
      const list = await session.withCsrf(session.agent.get('/api/admin/leads'));
      expect(list.status).toBe(200);
      expect(list.body).toHaveProperty('rows');
      expect(list.body).toHaveProperty('total');

      const kpis = await session.withCsrf(session.agent.get('/api/admin/leads/kpis'));
      expect(kpis.status).toBe(200);
    });

    it('returns 403 for Member on Users and Settings', async () => {
      const session = await signedInAgent(member);
      const users = await session.withCsrf(session.agent.get('/api/admin/users'));
      expect(users.status).toBe(403);

      const settings = await session.withCsrf(session.agent.get('/api/admin/settings'));
      expect(settings.status).toBe(403);
    });
  });

  describe('Users + Settings (Admin)', () => {
    it('lists users and updates settings', async () => {
      // Clear any lock from earlier
      const pool = getPool();
      await pool.query(
        'UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE email = ?',
        [admin.email],
      );

      const session = await signedInAgent(admin);
      const users = await session.withCsrf(session.agent.get('/api/admin/users'));
      expect(users.status).toBe(200);
      expect(users.body.users.length).toBeGreaterThanOrEqual(2);

      const settings = await session.withCsrf(session.agent.get('/api/admin/settings'));
      expect(settings.status).toBe(200);
      expect(settings.body.settings).toHaveProperty('product_name');

      const put = await session.withCsrf(session.agent.put('/api/admin/settings')).send({
        product_name: 'GCCYuga Test',
        retention_months: 18,
      });
      expect(put.status).toBe(200);
      expect(put.body.settings.product_name).toBe('GCCYuga Test');

      const testAi = await session.withCsrf(session.agent.post('/api/admin/settings/test-ai'));
      expect(testAi.status).toBe(200);
      expect(testAi.body.ok).toBe(true);

      const defaults = await session.withCsrf(session.agent.get('/api/admin/defaults'));
      expect(defaults.status).toBe(200);
      expect(defaults.body.version).toBeTruthy();

      const created = await session
        .withCsrf(session.agent.post('/api/admin/defaults'))
        .send({ overhead_pct: 12 });
      expect(created.status).toBe(201);

      const tmpl = await session
        .withCsrf(session.agent.post('/api/admin/settings/report-template'))
        .attach('file', Buffer.from('PK\x03\x04fake-pptx'), 'template.pptx');
      expect(tmpl.status).toBe(200);
      expect(tmpl.body.name).toMatch(/template/);
    });

    it('creates a user (invite emailed / logged)', async () => {
      const pool = getPool();
      await pool.query(
        'UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE email = ?',
        [admin.email],
      );
      const session = await signedInAgent(admin);
      const email = `new-user-${Date.now()}@meark.org`;
      const created = await session.withCsrf(session.agent.post('/api/admin/users')).send({
        name: 'New Person',
        email,
        role: 'member',
      });
      expect(created.status).toBe(201);
      expect(created.body.email).toBe(email);
      expect(created.body.authenticator).toBe('pending');
    });
  });

  describe('OpenAPI', () => {
    it('documents Admin tags and security schemes', async () => {
      const res = await agent().get('/api/openapi.json');
      expect(res.status).toBe(200);
      const doc = res.body;
      expect(doc.components.securitySchemes.AdminSession).toBeDefined();
      expect(doc.components.securitySchemes.AdminCsrf).toBeDefined();
      expect(doc.paths['/api/admin/auth/sign-in']).toBeDefined();
      expect(doc.paths['/api/admin/leads']).toBeDefined();
      expect(doc.paths['/api/admin/users']).toBeDefined();
      expect(doc.paths['/api/admin/settings']).toBeDefined();
      const tags = new Set();
      for (const p of Object.values(doc.paths)) {
        for (const op of Object.values(p)) {
          (op.tags || []).forEach((t) => tags.add(t));
        }
      }
      expect(tags.has('Admin Auth')).toBe(true);
      expect(tags.has('Admin Leads')).toBe(true);
      expect(tags.has('Admin Users')).toBe(true);
      expect(tags.has('Admin Settings')).toBe(true);
    });
  });
});
