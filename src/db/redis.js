import Redis from 'ioredis';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

/** @type {import('ioredis').default | null} */
let client = null;

export function getRedis() {
  if (client) return client;

  client = new Redis(config.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: true,
    connectTimeout: 2000,
    retryStrategy(times) {
      if (times > 2) return null;
      return Math.min(times * 200, 1000);
    },
  });

  client.on('error', (err) => {
    logger.debug({ err }, 'redis error');
  });

  return client;
}

/**
 * @returns {Promise<'up' | 'down'>}
 */
export async function checkRedis() {
  let probe = null;
  try {
    probe = new Redis(config.redisUrl, {
      lazyConnect: true,
      connectTimeout: 1500,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: () => null,
    });
    probe.on('error', () => {
      /* health probe — swallow connection noise */
    });
    await probe.connect();
    const pong = await probe.ping();
    return pong === 'PONG' ? 'up' : 'down';
  } catch (err) {
    logger.debug({ err }, 'redis health check failed');
    return 'down';
  } finally {
    if (probe) {
      probe.disconnect();
    }
  }
}

export async function closeRedis() {
  if (client) {
    await client.quit().catch(() => client?.disconnect());
    client = null;
  }
}
