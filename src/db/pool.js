import mysql from 'mysql2/promise';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

/** @type {import('mysql2/promise').Pool | null} */
let pool = null;
let poolKey = '';

function currentKey() {
  return [
    process.env.DATABASE_URL || '',
    process.env.DB_HOST || config.db.host,
    process.env.DB_PORT || config.db.port,
    process.env.DB_USER || config.db.user,
    process.env.DB_NAME || config.db.database,
  ].join('|');
}

function poolOptionsFromEnv() {
  return {
    host: process.env.DB_HOST || config.db.host,
    port: Number(process.env.DB_PORT || config.db.port),
    user: process.env.DB_USER || config.db.user,
    password: process.env.DB_PASSWORD || config.db.password,
    database: process.env.DB_NAME || config.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    // Drop idle sockets before remote MySQL / firewalls close them silently.
    maxIdle: 5,
    idleTimeout: 60_000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10_000,
    connectTimeout: 10_000,
    namedPlaceholders: true,
    timezone: 'Z',
    allowPublicKeyRetrieval: true,
    ssl: false,
  };
}

export function getPool() {
  const key = currentKey();
  if (pool && poolKey === key) return pool;

  if (pool) {
    // fire-and-forget close of stale pool
    pool.end().catch(() => {});
    pool = null;
  }

  if (process.env.DATABASE_URL) {
    pool = mysql.createPool(process.env.DATABASE_URL);
  } else {
    pool = mysql.createPool(poolOptionsFromEnv());
  }
  poolKey = key;
  return pool;
}

/** Recreate the pool after a fatal connection error (ETIMEDOUT, etc.). */
export async function resetPool() {
  if (pool) {
    await pool.end().catch(() => {});
    pool = null;
    poolKey = '';
  }
  return getPool();
}

/**
 * @returns {Promise<'up' | 'down'>}
 */
export async function checkDb() {
  try {
    const p = getPool();
    await p.query('SELECT 1');
    return 'up';
  } catch (err) {
    logger.debug({ err }, 'database health check failed');
    return 'down';
  }
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
    poolKey = '';
  }
}
