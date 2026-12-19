import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import { assessmentCookieName } from '../src/auth/assessmentCookie.js';
import { resetTestDatabase } from './helpers/db.js';

function agent() {
  return request.agent(createApp());
}

async function waitForStatus(ag, id, statuses, timeoutMs = 10_000) {
  const wanted = new Set(statuses);
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await ag.get(`/api/assessments/${id}`);
    if (res.status === 200 && wanted.has(res.body.status)) return res.body;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`Timeout waiting for status in ${[...wanted]}`);
}

async function readSseUntil(ag, path, terminalEvent, timeoutMs = 10_000) {
  const res = await ag.get(path).buffer(true).parse((res, callback) => {
    let data = '';
    res.setEncoding('utf8');
    res.on('data', (chunk) => {
      data += chunk;
    });
    res.on('end', () => callback(null, data));
    res.on('error', callback);
    setTimeout(() => {
      res.destroy();
      callback(null, data);
    }, timeoutMs);
  });
  const text = res.body || '';
  const events = [];
  const blocks = text.split('\n\n').filter(Boolean);
  for (const block of blocks) {
    const ev = /event:\s*(\w+)/.exec(block)?.[1];
    const dataLine = block
      .split('\n')
      .find((l) => l.startsWith('data: '));
    if (ev && dataLine) {
      try {
        events.push({ event: ev, data: JSON.parse(dataLine.slice(6)) });
      } catch {
        events.push({ event: ev, data: dataLine.slice(6) });
      }
    }
  }
  return { text, events, status: res.status };
}

describe('public Assessments API', () => {
  beforeAll(async () => {
    await resetTestDatabase();
  }, 180_000);

  afterAll(async () => {
    await closePool();
  });

  it('POST /api/assessments validates website', async () => {
    const res = await agent().post('/api/assessments').send({ website: 'not a domain' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates assessment, sets cookie, and refuses mismatched cookie', async () => {
    const ag = agent();
    const created = await ag.post('/api/assessments').send({ website: 'https://www.Example.com/about' });
    expect(created.status).toBe(201);
    expect(created.body.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(created.body.status).toBe('searching');
    expect(created.headers['set-cookie']?.join(';')).toContain(assessmentCookieName());

    await waitForStatus(ag, created.body.id, ['profile', 'model', 'done']);

    const ok = await ag.get(`/api/assessments/${created.body.id}`);
    expect(ok.status).toBe(200);
    expect(ok.body.websiteDomain).toBe('example.com');

    const other = agent();
    const forbidden = await other.get(`/api/assessments/${created.body.id}`);
    expect(forbidden.status).toBe(403);
  });

  it('SSE progress replays steps and finishes with done', async () => {
    const ag = agent();
    const created = await ag.post('/api/assessments').send({ website: 'acme-widgets.co.uk' });
    expect(created.status).toBe(201);
    // Wait until search finished so replay has events
    await waitForStatus(ag, created.body.id, ['profile', 'model', 'done']);

    const { events, status } = await readSseUntil(
      ag,
      `/api/assessments/${created.body.id}/progress`,
      'done',
      5000,
    );
    expect(status).toBe(200);
    expect(events.some((e) => e.event === 'step')).toBe(true);
    expect(events.some((e) => e.event === 'done')).toBe(true);
    const done = events.find((e) => e.event === 'done');
    expect(done.data.totalCount).toBeGreaterThan(0);
  });

  it('profile get/put, interests, model get/put/reset', async () => {
    const ag = agent();
    const created = await ag
      .post('/api/assessments')
      .send({ website: 'crestviewfinancial.com' });
    const id = created.body.id;
    await waitForStatus(ag, id, ['profile', 'model', 'done']);

    const profile = await ag.get(`/api/assessments/${id}/profile`);
    expect(profile.status).toBe(200);
    expect(profile.body.fields.length).toBeGreaterThan(0);

    const put = await ag.put(`/api/assessments/${id}/profile`).send({
      coverage: 'ext',
      employees: 2400,
      fields: [
        {
          fieldKey: 'companyName',
          valueText: 'Crestview Financial',
          confidence: 'High',
          isDefault: false,
        },
        {
          fieldKey: 'employees',
          valueNum: 2400,
          unit: 'people',
          confidence: 'High',
          isDefault: false,
        },
      ],
      countries: [{ countryCode: 'us', tzName: 'US Eastern', gapHours: 10.5, people: 2400 }],
      offshore: { kind: 'none' },
    });
    expect(put.status).toBe(200);
    expect(put.body.fields.some((f) => f.editedByUser)).toBe(true);

    const interests = await ag
      .put(`/api/assessments/${id}/interests`)
      .send({ interests: ['cost', 'talent'] });
    expect(interests.status).toBe(200);

    const model = await ag.get(`/api/assessments/${id}/model`);
    expect(model.status).toBe(200);
    expect(model.body.totals).toBeTruthy();
    expect(model.body.inputs.length).toBe(8);

    const saved = await ag.put(`/api/assessments/${id}/model`).send({
      settings: {
        domain: 'bfs',
        coverage: 'ext',
        overheadPct: 12,
        vendorMarginPct: 30,
        hqGapHours: 10.5,
        hqCountry: 'us',
      },
      inputs: model.body.inputs.map((r) => ({
        functionId: r.functionId,
        sourceKind: r.sourceKind,
        sourceCountry: r.sourceCountry,
        people: r.peopleOverride ?? r.people ?? 0,
        costOverrideK: r.costOverrideK,
        sharePct: Number(r.sharePct),
      })),
    });
    expect(saved.status).toBe(200);
    expect(saved.body.defaultsVersion).toBeGreaterThanOrEqual(1);
    expect(saved.body.totals.toIndia).toBeGreaterThanOrEqual(0);

    const reset = await ag.post(`/api/assessments/${id}/model/reset`);
    expect(reset.status).toBe(200);
    expect(reset.body.rows.length).toBe(8);
  });

  it('generate, summary, lead, call, request-report', async () => {
    const ag = agent();
    const created = await ag.post('/api/assessments').send({ website: 'beta-example.com' });
    const id = created.body.id;
    await waitForStatus(ag, id, ['profile', 'model', 'done']);
    await ag.get(`/api/assessments/${id}/model`);

    const gen = await ag.post(`/api/assessments/${id}/generate`);
    expect(gen.status).toBe(202);
    expect(gen.body.reportId).toMatch(/^[0-9a-f-]{36}$/i);

    await waitForStatus(ag, id, ['done'], 15_000);

    const { events } = await readSseUntil(
      ag,
      `/api/assessments/${id}/generate/progress`,
      'done',
      5000,
    );
    expect(events.some((e) => e.event === 'step' || e.event === 'summaryReady' || e.event === 'done')).toBe(
      true,
    );

    const summary = await ag.get(`/api/assessments/${id}/summary`);
    expect(summary.status).toBe(200);
    expect(summary.body.summaryMd).toContain('GCC');

    const badLead = await ag.post(`/api/assessments/${id}/lead`).send({
      email: 'not-an-email',
      consent: true,
      choice: 'summary',
    });
    expect(badLead.status).toBe(400);

    const lead = await ag.post(`/api/assessments/${id}/lead`).send({
      email: 'person@othercorp.com',
      consent: true,
      choice: 'summary',
    });
    expect(lead.status).toBe(201);
    expect(lead.body.emailDomainMatch).toBe(false);

    const upgrade = await ag.post(`/api/leads/${lead.body.leadId}/request-report`);
    expect(upgrade.status).toBe(200);
    expect(upgrade.body.choice).toBe('report');

    // Switch outcome to call and save scheduling details
    await ag.post(`/api/assessments/${id}/lead`).send({
      email: 'person@othercorp.com',
      consent: true,
      choice: 'call',
    });
    const call = await ag.put(`/api/leads/${lead.body.leadId}/call`).send({
      fullName: 'Alex Person',
      role: 'COO',
      phone: '+1 555 0100',
      timeframe: 'Within 6 months',
      preferredDay: '2026-12-22',
      preferredSlot: 'Morning',
      timezone: 'US Eastern',
    });
    expect(call.status).toBe(200);
  });

  it('openapi lists Assessments endpoints', async () => {
    const res = await agent().get('/api/openapi.json');
    expect(res.status).toBe(200);
    const paths = res.body.paths;
    expect(paths['/api/assessments']).toBeDefined();
    expect(paths['/api/assessments/{id}/progress']).toBeDefined();
    expect(paths['/api/assessments/{id}/model']).toBeDefined();
    expect(paths['/api/assessments/{id}/generate']).toBeDefined();
    expect(paths['/api/leads/{leadId}/call']).toBeDefined();
    expect(paths['/api/assessments'].post.tags).toContain('Assessments');
  });
});
