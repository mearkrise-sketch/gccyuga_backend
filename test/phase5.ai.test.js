import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import { resetTestDatabase } from './helpers/db.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function agent() {
  return request.agent(createApp());
}

async function waitForStatus(ag, id, statuses, timeoutMs = 20_000) {
  const wanted = new Set(statuses);
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await ag.get(`/api/assessments/${id}`);
    if (res.status === 200 && wanted.has(res.body.status)) return res.body;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`Timeout waiting for status in ${[...wanted]}`);
}

describe('Phase 5 — AI jobs (fixtures)', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_FIXTURES = '1';
    await resetTestDatabase();
  }, 180_000);

  afterAll(async () => {
    await closePool();
  });

  it('cache hit returns the profile in under 3 s', async () => {
    const domain = `cache-hit-${Date.now()}.example`;
    const ag1 = agent();
    const first = await ag1.post('/api/assessments').send({ website: domain });
    expect(first.status).toBe(201);
    await waitForStatus(ag1, first.body.id, ['profile', 'model', 'done']);

    const ag2 = agent();
    const t0 = Date.now();
    const second = await ag2.post('/api/assessments').send({ website: domain });
    expect(second.status).toBe(201);
    await waitForStatus(ag2, second.body.id, ['profile', 'model', 'done'], 5_000);
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeLessThan(3_000);

    const profile = await ag2.get(`/api/assessments/${second.body.id}`);
    expect(profile.status).toBe(200);
    expect(profile.body.companyName).toBeTruthy();
  });

  it('report job produces both PPTX and PDF files', async () => {
    const ag = agent();
    const created = await ag.post('/api/assessments').send({
      website: `report-files-${Date.now()}.example`,
    });
    const id = created.body.id;
    await waitForStatus(ag, id, ['profile', 'model', 'done']);
    await ag.get(`/api/assessments/${id}/model`);

    const gen = await ag.post(`/api/assessments/${id}/generate`);
    expect(gen.status).toBe(202);
    const reportId = gen.body.reportId;
    expect(reportId).toMatch(/^[0-9a-f-]{36}$/i);

    await waitForStatus(ag, id, ['done'], 30_000);

    const pptx = join(root, 'storage', 'reports', reportId, 'report.pptx');
    const pdf = join(root, 'storage', 'reports', reportId, 'report.pdf');
    expect(existsSync(pptx)).toBe(true);
    expect(existsSync(pdf)).toBe(true);

    const summary = await ag.get(`/api/assessments/${id}/summary`);
    expect(summary.status).toBe(200);
    expect(summary.body.summaryMd).toBeTruthy();
    expect(summary.body.summaryMd).toMatch(/\d/);
  });
});
