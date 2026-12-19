import { getPool, resetPool } from '../db/pool.js';
import { AppError, mapSqlSignalError } from '../utils/errors.js';
import { toCamelCase } from '../utils/case.js';

const TRANSIENT_DB_CODES = new Set([
  'ETIMEDOUT',
  'ECONNRESET',
  'ECONNREFUSED',
  'PROTOCOL_CONNECTION_LOST',
  'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR',
]);

function isTransientDbError(err) {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String(err.code) : '';
  return TRANSIENT_DB_CODES.has(code) || ('fatal' in err && err.fatal === true);
}

/**
 * Call a stored procedure and return camelCased result sets.
 * mysql2 returns [rows, fields] for one result set, or an array of result sets
 * when multiple SELECTs are used.
 *
 * @param {string} name
 * @param {unknown[]} [params]
 * @returns {Promise<unknown[][]>} array of result-set row arrays (camelCased)
 */
export async function call(name, params = []) {
  const placeholders = params.map(() => '?').join(', ');
  const sql = placeholders ? `CALL ${name}(${placeholders})` : `CALL ${name}()`;

  try {
    return await queryCall(sql, params);
  } catch (err) {
    if (err && typeof err === 'object' && 'sqlState' in err && err.sqlState === '45000') {
      throw mapSqlSignalError(err);
    }
    // Some drivers surface SIGNAL as ER_SIGNAL_EXCEPTION without sqlState consistently
    if (err && typeof err === 'object' && 'errno' in err && err.errno === 1644) {
      throw mapSqlSignalError(err);
    }
    if (isTransientDbError(err)) {
      // Stale remote connections (DigitalOcean / firewalls) often surface as read ETIMEDOUT.
      await resetPool();
      try {
        return await queryCall(sql, params);
      } catch (retryErr) {
        if (isTransientDbError(retryErr)) {
          throw new AppError(
            'DB_UNAVAILABLE',
            'Database connection timed out. Please try again.',
            503,
          );
        }
        throw retryErr;
      }
    }
    throw err;
  }
}

/**
 * @param {string} sql
 * @param {unknown[]} params
 */
async function queryCall(sql, params) {
  const pool = getPool();
  const [result] = await pool.query(sql, params);
  return normalizeResultSets(result);
}

/**
 * @param {unknown} result
 * @returns {unknown[][]}
 */
function normalizeResultSets(result) {
  if (!result) return [];
  // Single result set: array of row objects
  if (Array.isArray(result) && (result.length === 0 || !Array.isArray(result[0]))) {
    // Could be rows OR OkPacket. OkPacket has affectedRows.
    if (result.length && typeof result[0] === 'object' && result[0] !== null && 'affectedRows' in result[0]) {
      return [];
    }
    return [/** @type {unknown[]} */ (toCamelCase(result))];
  }
  // Multiple result sets: array of arrays (plus possible OkPackets)
  if (Array.isArray(result)) {
    return result
      .filter((set) => Array.isArray(set))
      .map((set) => /** @type {unknown[]} */ (toCamelCase(set)));
  }
  return [];
}

/**
 * First row of the first result set, or null.
 * @param {string} name
 * @param {unknown[]} [params]
 */
export async function callOne(name, params = []) {
  const sets = await call(name, params);
  const rows = sets[0] || [];
  return rows[0] ?? null;
}

/**
 * First result set rows.
 * @param {string} name
 * @param {unknown[]} [params]
 */
export async function callRows(name, params = []) {
  const sets = await call(name, params);
  return sets[0] || [];
}
