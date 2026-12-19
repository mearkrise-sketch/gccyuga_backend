import { createConnection } from 'mysql2/promise';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import dotenv from 'dotenv';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { closePool } from '../src/db/pool.js';

const execFileAsync = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: join(root, '.env') });

const EXPECTED_TABLES = [
  'schema_migrations',
  'defaults_versions',
  'default_functions',
  'default_domain_mix',
  'default_countries',
  'default_shift_rules',
  'default_coverage_addons',
  'assessments',
  'profile_fields',
  'assessment_countries',
  'offshore_presence',
  'model_settings',
  'model_inputs',
  'model_results',
  'model_totals',
  'jobs',
  'job_events',
  'search_cache',
  'leads',
  'call_requests',
  'reports',
  'report_downloads',
  'report_sends',
  'lead_updates',
  'users',
  'recovery_codes',
  'invites',
  'password_resets',
  'sessions',
  'totp_used',
  'audit_log',
  'settings',
  'prompt_templates',
  'ai_calls',
];

/** Expected foreign keys: table → referenced table (at least one FK to each). */
const EXPECTED_FKS = {
  default_functions: ['defaults_versions'],
  default_domain_mix: ['defaults_versions', 'default_functions'],
  default_countries: ['defaults_versions'],
  default_shift_rules: ['defaults_versions'],
  default_coverage_addons: ['defaults_versions'],
  assessments: ['defaults_versions'],
  profile_fields: ['assessments'],
  assessment_countries: ['assessments'],
  offshore_presence: ['assessments'],
  model_settings: ['assessments'],
  model_inputs: ['assessments'],
  model_results: ['assessments'],
  model_totals: ['assessments'],
  jobs: ['assessments'],
  job_events: ['jobs'],
  leads: ['assessments'],
  call_requests: ['leads'],
  reports: ['assessments', 'leads', 'defaults_versions'],
  report_downloads: ['reports', 'users'],
  report_sends: ['reports', 'users'],
  lead_updates: ['leads', 'users'],
  recovery_codes: ['users'],
  invites: ['users'],
  password_resets: ['users'],
  sessions: ['users'],
  totp_used: ['users'],
  audit_log: ['users'],
  settings: ['users'],
  ai_calls: ['assessments'],
  defaults_versions: ['users'],
};

function dbConfig(database) {
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'gccyuga',
    password: process.env.DB_PASSWORD || 'gccyuga',
    database,
    multipleStatements: true,
    timezone: 'Z',
    allowPublicKeyRetrieval: true,
    ssl: false,
  };
}

describe('database schema', () => {
  const testDb = process.env.DB_NAME_TEST || 'gcc_yuga_test';
  /** @type {import('mysql2/promise').Connection} */
  let conn;

  beforeAll(async () => {
    process.env.DB_NAME = testDb;
    process.env.NODE_ENV = 'test';
    await execFileAsync(process.execPath, ['db/migrate.js', '--reset'], {
      cwd: root,
      env: { ...process.env, DB_NAME: testDb, NODE_ENV: 'test' },
    });
    await closePool();
    conn = await createConnection(dbConfig(testDb));
  }, 120_000);

  afterAll(async () => {
    if (conn) await conn.end();
  });

  it('creates every expected table', async () => {
    const [rows] = await conn.query(
      `SELECT table_name AS name
       FROM information_schema.tables
       WHERE table_schema = ? AND table_type = 'BASE TABLE'`,
      [testDb],
    );
    const names = rows.map((r) => r.name).sort();
    for (const table of EXPECTED_TABLES) {
      expect(names, `missing table ${table}`).toContain(table);
    }
  });

  it('has the expected foreign keys', async () => {
    const [rows] = await conn.query(
      `SELECT TABLE_NAME AS table_name, REFERENCED_TABLE_NAME AS referenced_table
       FROM information_schema.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = ?
         AND REFERENCED_TABLE_NAME IS NOT NULL`,
      [testDb],
    );

    /** @type {Record<string, Set<string>>} */
    const byTable = {};
    for (const row of rows) {
      byTable[row.table_name] ??= new Set();
      byTable[row.table_name].add(row.referenced_table);
    }

    for (const [table, refs] of Object.entries(EXPECTED_FKS)) {
      expect(byTable[table], `no FKs on ${table}`).toBeDefined();
      for (const ref of refs) {
        expect(
          byTable[table].has(ref),
          `${table} should reference ${ref}`,
        ).toBe(true);
      }
    }
  });

  it('seeded defaults version 1 and admin invite', async () => {
    const [[defaults]] = await conn.query(
      'SELECT overhead_pct, vendor_margin_pct, threshold_two_cities FROM defaults_versions WHERE version = 1',
    );
    expect(Number(defaults.overhead_pct)).toBe(12);
    expect(Number(defaults.vendor_margin_pct)).toBe(30);
    expect(Number(defaults.threshold_two_cities)).toBe(75);

    const [[fnCount]] = await conn.query(
      'SELECT COUNT(*) AS c FROM default_functions WHERE version = 1',
    );
    expect(Number(fnCount.c)).toBe(8);

    const [[admin]] = await conn.query(
      "SELECT id FROM users WHERE email = 'admin@meark.org'",
    );
    expect(admin).toBeTruthy();

    const [[invite]] = await conn.query(
      'SELECT id FROM invites WHERE user_id = ? AND used_at IS NULL',
      [admin.id],
    );
    expect(invite).toBeTruthy();
  });
});
