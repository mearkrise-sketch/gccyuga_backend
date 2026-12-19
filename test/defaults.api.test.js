import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { closePool } from '../src/db/pool.js';
import { resetTestDatabase } from './helpers/db.js';

describe('GET /api/defaults/current', () => {
  beforeAll(async () => {
    await resetTestDatabase();
  }, 180_000);

  afterAll(async () => {
    await closePool();
  });

  it('returns versioned defaults for preview', async () => {
    const app = createApp();
    const res = await request(app).get('/api/defaults/current');
    expect(res.status).toBe(200);
    expect(res.body.version).toBeGreaterThanOrEqual(1);
    expect(res.body.functions).toHaveLength(8);
    expect(res.body.countries.length).toBeGreaterThanOrEqual(10);
    expect(res.body.overheadPct).toBe(12);
    expect(res.body.shiftRules).toHaveLength(3);
    expect(res.body.coverageAddons).toHaveLength(3);
  });

  it('openapi documents the Defaults tag', async () => {
    const app = createApp();
    const res = await request(app).get('/api/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.paths['/api/defaults/current']).toBeDefined();
    const tag = res.body.paths['/api/defaults/current'].get.tags;
    expect(tag).toContain('Defaults');
    expect(res.body.components.schemas.DefaultsCurrentResponse).toBeDefined();
  });
});
