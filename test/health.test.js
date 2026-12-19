import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('GET /api/health', () => {
  it('returns health payload', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      version: expect.any(String),
      fixtureVersion: expect.any(String),
    });
    expect(['up', 'down']).toContain(res.body.db);
    expect(['up', 'down']).toContain(res.body.redis);
    expect(typeof res.body.ok).toBe('boolean');
  });
});

describe('GET /api/docs', () => {
  it('serves swagger ui', async () => {
    const app = createApp();
    const res = await request(app).get('/api/docs/');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/swagger/i);
  });
});

describe('GET /api/openapi.json', () => {
  it('returns openapi 3.1 document', async () => {
    const app = createApp();
    const res = await request(app).get('/api/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\.1/);
    expect(res.body.paths['/api/health']).toBeDefined();
  });
});
