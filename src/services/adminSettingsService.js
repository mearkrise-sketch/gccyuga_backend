import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as systemRepository from '../repositories/systemRepository.js';
import * as defaultsRepository from '../repositories/defaultsRepository.js';
import { encryptSecret, maskSecret } from '../utils/crypto.js';
import { callAi, getProvider } from '../ai/client.js';
import { AppError, ValidationError } from '../utils/errors.js';
import { z } from 'zod';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

const SECRET_KEYS = new Set([
  'ai_anthropic_key',
  'ai_openai_key',
  'search_api_key',
]);

function clientIp(req) {
  return req.ip || req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || null;
}

function parseValue(raw) {
  if (raw == null) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export async function getSettings() {
  const rows = await systemRepository.settingsGetAll();
  const settings = {};
  for (const r of rows) {
    let value = parseValue(r.valueJson);
    if (r.isSecret) {
      if (value == null || value === '' || value === 'null') settings[r.settingKey] = null;
      else {
        // value may be encrypted string in JSON
        const plain = typeof value === 'string' ? value : String(value);
        settings[r.settingKey] = maskSecret(plain.length > 20 ? plain : '••••••••');
      }
    } else {
      settings[r.settingKey] = value;
    }
  }
  return { settings };
}

export async function putSettings(req, body) {
  const allowed = [
    'product_name',
    'tagline',
    'footer_text',
    'logo_data_url',
    'alert_emails',
    'ai_provider',
    'ai_anthropic_model',
    'ai_openai_model',
    'ai_anthropic_key',
    'ai_openai_key',
    'search_provider',
    'search_api_name',
    'search_api_key',
    'video_url',
    'video_title',
    'video_length',
    'report_template_name',
    'retention_months',
  ];
  for (const key of allowed) {
    if (!(key in body)) continue;
    let value = body[key];
    const isSecret = SECRET_KEYS.has(key);
    if (isSecret) {
      if (value == null || value === '' || String(value).includes('••••')) continue;
      value = encryptSecret(String(value));
    }
    if (key === 'alert_emails') {
      if (!Array.isArray(value)) value = [];
      value = value.filter((e) => typeof e === 'string' && e.includes('@')).slice(0, 2);
    }
    if (key === 'retention_months') {
      value = Number(value) || 24;
    }
    await systemRepository.settingSet(key, value, isSecret, req.adminUser.id);
  }
  await systemRepository.auditAdd(
    req.adminUser.id,
    'settings.update',
    'settings',
    null,
    clientIp(req),
    { keys: Object.keys(body) },
  );
  return getSettings();
}

export async function testAi(req) {
  try {
    // Force live provider unless fixtures forced
    const prev = process.env.AI_FIXTURES;
    if (process.env.NODE_ENV === 'test') {
      // In tests, fixture provider is fine
      const provider = await getProvider();
      const result = await provider.complete({
        kind: 'summary',
        system: 'Reply with JSON {"ok":true}',
        user: 'ping',
        timeoutMs: 15_000,
      });
      await systemRepository.auditAdd(
        req.adminUser.id,
        'settings.test_ai',
        'settings',
        null,
        clientIp(req),
        { ok: !!result.ok },
      );
      return { ok: !!result.ok, provider: result.provider, model: result.model, error: result.error || null };
    }
    process.env.AI_FIXTURES = '0';
    try {
      await callAi({
        kind: 'summary',
        system: 'You are a connectivity test. Reply with JSON only: {"ok":true}',
        user: 'ping',
        schema: z.object({ ok: z.boolean() }),
        timeoutMs: 20_000,
        assessmentId: null,
      });
      await systemRepository.auditAdd(
        req.adminUser.id,
        'settings.test_ai',
        'settings',
        null,
        clientIp(req),
        { ok: true },
      );
      return { ok: true };
    } finally {
      if (prev === undefined) delete process.env.AI_FIXTURES;
      else process.env.AI_FIXTURES = prev;
    }
  } catch (err) {
    await systemRepository.auditAdd(
      req.adminUser.id,
      'settings.test_ai',
      'settings',
      null,
      clientIp(req),
      { ok: false, error: err.message },
    );
    return { ok: false, error: err.message };
  }
}

export async function getDefaults() {
  return defaultsRepository.getCurrent();
}

export async function createDefaults(req, body) {
  if (!body || typeof body !== 'object') {
    throw new ValidationError('VALIDATION_ERROR', 'Defaults JSON required');
  }
  const created = await defaultsRepository.createVersion(body, req.adminUser.id);
  await systemRepository.auditAdd(
    req.adminUser.id,
    'defaults.create',
    'defaults',
    String(created?.version ?? ''),
    clientIp(req),
    null,
  );
  return created;
}

export async function uploadReportTemplate(req, file) {
  if (!file?.buffer) throw new ValidationError('VALIDATION_ERROR', 'Template file required');
  const name = file.originalname || 'report-template.pptx';
  const lower = name.toLowerCase();
  if (!lower.endsWith('.pptx') && !lower.endsWith('.potx')) {
    throw new ValidationError(
      'VALIDATION_ERROR',
      'Upload a PowerPoint master (.pptx or .potx)',
    );
  }
  if (file.size != null && file.size > 15 * 1024 * 1024) {
    throw new AppError('PAYLOAD_TOO_LARGE', 'File exceeds the 15 MB upload limit', 413);
  }
  const dir = join(root, 'storage', 'templates');
  mkdirSync(dir, { recursive: true });
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = join(dir, safe);
  writeFileSync(path, file.buffer);
  await systemRepository.settingSet(
    'report_template_name',
    safe,
    false,
    req.adminUser.id,
  );
  await systemRepository.auditAdd(
    req.adminUser.id,
    'settings.report_template',
    'settings',
    safe,
    clientIp(req),
    null,
  );
  return { name: safe, path: `storage/templates/${safe}` };
}
