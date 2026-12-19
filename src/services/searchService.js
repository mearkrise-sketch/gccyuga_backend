import { randomUUID } from 'node:crypto';
import * as assessmentsRepository from '../repositories/assessmentsRepository.js';
import * as jobsRepository from '../repositories/jobsRepository.js';
import {
  SEARCH_STEPS,
  applySearchResult,
  runCachedSearchJob,
  runSearchJob,
} from '../jobs/searchJob.js';
import { unwrapSearchCache } from './searchCacheMeta.js';
import { logger } from '../utils/logger.js';

/**
 * Start search: use 30-day cache (never fixture/Acme-poisoned) or create a job.
 */
export async function startSearch(assessmentId, domain) {
  const cached = await jobsRepository.getSearchCache(domain, 30);
  if (cached?.resultJson) {
    const raw =
      typeof cached.resultJson === 'string' ? JSON.parse(cached.resultJson) : cached.resultJson;
    const unwrapped = unwrapSearchCache(raw);
    if (unwrapped.ok) {
      const jobId = randomUUID();
      await jobsRepository.createJob(jobId, assessmentId, 'search');
      setImmediate(() => {
        void runCachedSearchJob({ jobId, assessmentId, payload: unwrapped.payload }).catch((err) =>
          logger.error({ err, assessmentId }, 'cached search failed'),
        );
      });
      return { jobId, fromCache: true };
    }
    logger.warn(
      { domain, reason: unwrapped.reason },
      'Ignoring poisoned or fixture search cache; running fresh research',
    );
  }

  const jobId = randomUUID();
  await jobsRepository.createJob(jobId, assessmentId, 'search');
  setImmediate(() => {
    void runSearchJob({ jobId, assessmentId, domain }).catch(async (err) => {
      logger.error({ err, assessmentId }, 'search job failed');
      await assessmentsRepository.setStatus(assessmentId, 'failed').catch(() => {});
      await jobsRepository.finishJob(jobId, 'failed', err.message || 'search failed').catch(() => {});
    });
  });
  return { jobId, fromCache: false };
}

export { SEARCH_STEPS, applySearchResult };
