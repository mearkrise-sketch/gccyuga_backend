#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Migration runner: migrations → procedures → seeds.
 * Usage:
 *   node db/migrate.js              # migrate (default)
 *   node db/migrate.js --reset      # drop & recreate DB (dev/test only), then migrate
 *   node db/migrate.js --seed       # run seeds only
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), '..', '.env') });

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname);
const MIGRATIONS_DIR = join(ROOT, 'migrations');
const PROCEDURES_DIR = join(ROOT, 'procedures');
const SEEDS_DIR = join(ROOT, 'seeds');

const args = new Set(process.argv.slice(2));
const doReset = args.has('--reset');
const seedOnly = args.has('--seed');

function dbConfig(database) {
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: database ?? url.pathname.replace(/^\//, ''),
      multipleStatements: true,
      timezone: 'Z',
      dateStrings: true,
      allowPublicKeyRetrieval: true,
      ssl: false,
    };
  }
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'gccyuga',
    password: process.env.DB_PASSWORD || 'gccyuga',
    database: database ?? process.env.DB_NAME ?? 'gccyuga',
    multipleStatements: true,
    timezone: 'Z',
    dateStrings: true,
    allowPublicKeyRetrieval: true,
    ssl: false,
  };
}

async function listSqlFiles(dir) {
  let names;
  try {
    names = await readdir(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  return names.filter((n) => n.endsWith('.sql')).sort();
}

async function ensureMigrationsTable(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(255) NOT NULL,
      applied_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
      PRIMARY KEY (id),
      UNIQUE KEY uq_schema_migrations_name (name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  `);
}

async function appliedMigrations(conn) {
  const [rows] = await conn.query('SELECT name FROM schema_migrations ORDER BY name');
  return new Set(rows.map((r) => r.name));
}

async function runSqlFile(conn, filePath, label) {
  const sql = await readFile(filePath, 'utf8');
  const trimmed = sql.trim();
  if (!trimmed) {
    console.log(`  skip empty ${label}`);
    return;
  }
  try {
    await conn.query(trimmed);
  } catch (err) {
    err.message = `Failed on ${label}: ${err.message}`;
    throw err;
  }
}

async function runMigrations(conn) {
  await ensureMigrationsTable(conn);
  const applied = await appliedMigrations(conn);
  const files = await listSqlFiles(MIGRATIONS_DIR);
  if (files.length === 0) {
    console.log('No migration files.');
    return;
  }
  for (const name of files) {
    if (applied.has(name)) {
      console.log(`  already applied ${name}`);
      continue;
    }
    console.log(`  applying ${name}`);
    await runSqlFile(conn, join(MIGRATIONS_DIR, name), name);
    await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [name]);
  }
}

async function runProcedureFile(conn, filePath, label) {
  const sql = (await readFile(filePath, 'utf8')).trim();
  if (!sql) {
    console.log(`  skip empty ${label}`);
    return;
  }
  // DROP and CREATE must be separate COM_QUERY packets so body semicolons are safe.
  const dropMatch = sql.match(/DROP\s+PROCEDURE\s+IF\s+EXISTS\s+[`\w]+\s*;/i);
  try {
    if (dropMatch) {
      await conn.query(dropMatch[0]);
    }
    const createSql = sql.replace(/DROP\s+PROCEDURE\s+IF\s+EXISTS\s+[`\w]+\s*;/i, '').trim();
    if (createSql) {
      await conn.query(createSql);
    }
  } catch (err) {
    err.message = `Failed on ${label}: ${err.message}`;
    throw err;
  }
}

async function runProcedures(conn) {
  const files = await listSqlFiles(PROCEDURES_DIR);
  if (files.length === 0) {
    console.log('No procedure files.');
    return;
  }
  for (const name of files) {
    console.log(`  recreating ${name}`);
    await runProcedureFile(conn, join(PROCEDURES_DIR, name), name);
  }
}

async function runSqlSeeds(conn) {
  const files = await listSqlFiles(SEEDS_DIR);
  for (const name of files) {
    console.log(`  seeding ${name}`);
    await runSqlFile(conn, join(SEEDS_DIR, name), name);
  }
}

/**
 * Ensures one Admin exists with a pending invite; prints the raw invite token once when created.
 */
async function seedAdminInvite(conn) {
  const adminEmail = 'admin@meark.org';
  const [[existing]] = await conn.query('SELECT id FROM users WHERE email = ? LIMIT 1', [adminEmail]);

  let userId = existing?.id;
  if (!userId) {
    userId = cryptoRandomUuid();
    await conn.query(
      `INSERT INTO users (id, name, email, role, active, password_hash, totp_enabled)
       VALUES (?, 'Admin', ?, 'admin', 1, NULL, 0)`,
      [userId, adminEmail],
    );
    console.log(`  created admin user ${adminEmail}`);
  }

  const [[openInvite]] = await conn.query(
    `SELECT id FROM invites WHERE user_id = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP(3) LIMIT 1`,
    [userId],
  );
  if (openInvite) {
    console.log('  admin invite already pending (token was printed on first seed)');
    return;
  }

  const token = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const inviteId = cryptoRandomUuid();
  await conn.query(
    `INSERT INTO invites (id, user_id, token_hash, expires_at)
     VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 14 DAY))`,
    [inviteId, userId, tokenHash],
  );

  console.log('');
  console.log('══════════════════════════════════════════════════════════');
  console.log('  ADMIN INVITE TOKEN (save this — shown only when created)');
  console.log(`  ${token}`);
  console.log(`  Sign-in email: ${adminEmail}`);
  console.log('══════════════════════════════════════════════════════════');
  console.log('');
}

function cryptoRandomUuid() {
  return randomUUID();
}

async function resetDatabase() {
  const env = process.env.NODE_ENV || 'development';
  if (env !== 'development' && env !== 'test') {
    throw new Error(`db:reset is only allowed in development or test (NODE_ENV=${env})`);
  }
  const cfg = dbConfig(undefined);
  const dbName = cfg.database;
  if (!dbName) throw new Error('Database name is required for reset');

  const admin = await mysql.createConnection({ ...cfg, database: undefined });
  try {
    console.log(`Dropping database ${dbName}…`);
    await admin.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
    try {
      await admin.query(
        `CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
      );
    } catch (err) {
      // Parallel test runners may race on create after drop.
      if (err && err.errno === 1007) {
        await admin.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
        await admin.query(
          `CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
        );
      } else {
        throw err;
      }
    }
    console.log(`Created database ${dbName}`);
  } finally {
    await admin.end();
  }
}

async function migrate() {
  if (doReset) {
    await resetDatabase();
  }

  const conn = await mysql.createConnection(dbConfig());
  try {
    if (!seedOnly) {
      console.log('Running migrations…');
      await runMigrations(conn);
      console.log('Recreating procedures…');
      await runProcedures(conn);
    }
    console.log('Running seeds…');
    await runSqlSeeds(conn);
    await seedAdminInvite(conn);
    console.log('Done.');
  } finally {
    await conn.end();
  }
}

migrate().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
