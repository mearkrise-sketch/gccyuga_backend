/**
 * Clear poisoned / all search_cache rows so assessments re-run live research.
 * Usage: node scripts/clear-search-cache.mjs
 */
import 'dotenv/config';
import { getPool, closePool } from '../src/db/pool.js';

const pool = getPool();
try {
  const [result] = await pool.query('DELETE FROM search_cache');
  console.log(`Cleared search_cache rows: ${result.affectedRows ?? result.affected_rows ?? '?'}`);
} finally {
  await closePool();
}
