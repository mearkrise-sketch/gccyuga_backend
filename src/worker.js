import { Worker } from 'bullmq';
import { config } from './config.js';
import {
  RETENTION_JOB_NAME,
  ensureRetentionSchedule,
  runRetentionPurge,
} from './jobs/retentionJob.js';
import { QUEUE_NAME } from './jobs/queues.js';
import { logger } from './utils/logger.js';

const connection = { url: config.redisUrl };

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
    if (job.name === RETENTION_JOB_NAME) {
      return runRetentionPurge();
    }
    logger.info({ jobId: job.id, name: job.name }, 'Processing job');
    return { ok: true };
  },
  { connection },
);

worker.on('ready', () => {
  logger.info({ queue: QUEUE_NAME }, 'BullMQ worker ready');
});

worker.on('failed', (job, err) => {
  logger.error({ jobId: job?.id, name: job?.name, err }, 'Job failed');
});

async function boot() {
  try {
    await ensureRetentionSchedule();
  } catch (err) {
    logger.error({ err }, 'Failed to register retention schedule');
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info({ signal }, 'Worker shutting down');
  await worker.close();
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

void boot();
