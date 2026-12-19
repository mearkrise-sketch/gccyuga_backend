import * as systemRepository from '../repositories/systemRepository.js';
import { logger } from '../utils/logger.js';
import { getQueue } from './queues.js';

export const RETENTION_JOB_NAME = 'retention.purge';
export const RETENTION_SCHEDULER_ID = 'retention-daily';

/** Cron: daily at 03:00 UTC. */
const RETENTION_CRON = '0 3 * * *';

function parseRetentionMonths(settings) {
  const row = (settings || []).find((s) => s.settingKey === 'retention_months');
  let value = row?.valueJson;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      /* keep string */
    }
  }
  const months = Number(value);
  return Number.isFinite(months) && months > 0 ? Math.floor(months) : 24;
}

/**
 * Register (or refresh) the daily BullMQ repeatable retention job.
 * Safe to call on every worker boot — upsert replaces the prior schedule.
 */
export async function ensureRetentionSchedule() {
  const queue = getQueue();
  await queue.upsertJobScheduler(
    RETENTION_SCHEDULER_ID,
    { pattern: RETENTION_CRON },
    {
      name: RETENTION_JOB_NAME,
      data: {},
      opts: {
        removeOnComplete: 20,
        removeOnFail: 50,
      },
    },
  );
  logger.info(
    { schedulerId: RETENTION_SCHEDULER_ID, pattern: RETENTION_CRON },
    'Retention purge schedule registered',
  );
}

/** Run sp_retention_purge using the configured retention_months setting. */
export async function runRetentionPurge() {
  const settings = await systemRepository.settingsGetAll();
  const months = parseRetentionMonths(settings);
  const result = await systemRepository.retentionPurge(months);
  logger.info({ months, result }, 'Retention purge completed');
  return { months, result };
}
