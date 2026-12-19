import { config } from '../config.js';
import { checkDb } from '../db/pool.js';
import { checkRedis } from '../db/redis.js';

export async function getHealth(_req, res, next) {
  try {
    const [db, redis] = await Promise.all([checkDb(), checkRedis()]);
    const body = {
      ok: db === 'up' && redis === 'up',
      db,
      redis,
      version: config.version,
      fixtureVersion: config.fixtureVersion,
    };
    res.status(200).json(body);
  } catch (err) {
    next(err);
  }
}
