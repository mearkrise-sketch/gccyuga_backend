import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import { runRetentionPurge } from '../src/jobs/retentionJob.js';
import { resetTestDatabase } from './helpers/db.js';
import { provisionUser, signedInAgent } from './helpers/admin.js';

describe('Phase 8 hardening', () => {
  /** @type {Awaited<ReturnType<typeof provisionUser>>} */
  let admin;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_FIXTURES = '1';
    await resetTestDatabase();
    admin = await provisionUser({
      name: 'Hardening Admin',
      email: 'hardening-admin@meark.org',
      role: 'admin',
    });
  }, 180_000);

  afterAll(async () => {
    await closePool();
  });

  it('rejects JSON bodies over 1mb', async () => {
    const res = await request(createApp())
      .post('/api/assessments')
      .set('Content-Type', 'application/json')
      .send(`{"website":"${'x'.repeat(1_100_000)}"}`);
    expect(res.status).toBe(413);
    expect(res.body.error?.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('rejects report-template uploads that are not pptx/potx', async () => {
    const session = await signedInAgent(admin);
    const res = await session
      .withCsrf(session.agent.post('/api/admin/settings/report-template'))
      .attach('file', Buffer.from('%PDF-1.4'), {
        filename: 'not-a-deck.pdf',
        contentType: 'application/pdf',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/PowerPoint|\.pptx|\.potx/i);
  });

  it('runs retention purge via job helper', async () => {
    const out = await runRetentionPurge();
    expect(out.months).toBeGreaterThan(0);
    expect(out.result).toBeTruthy();
  });
});
