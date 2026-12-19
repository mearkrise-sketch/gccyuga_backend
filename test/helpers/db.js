import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import dotenv from 'dotenv';
import { closePool } from '../../src/db/pool.js';

const execFileAsync = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: join(root, '.env') });

export const TEST_DB = process.env.DB_NAME_TEST || 'gcc_yuga_test';

/**
 * Reset the test database and point the app pool at it.
 */
export async function resetTestDatabase() {
  process.env.DB_NAME = TEST_DB;
  process.env.NODE_ENV = 'test';
  await closePool();
  await execFileAsync(process.execPath, ['db/migrate.js', '--reset'], {
    cwd: root,
    env: { ...process.env, DB_NAME: TEST_DB, NODE_ENV: 'test' },
    maxBuffer: 10 * 1024 * 1024,
  });
  await closePool();
}

export function uuid() {
  return crypto.randomUUID();
}
