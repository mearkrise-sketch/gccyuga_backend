import * as assessmentsRepository from '../repositories/assessmentsRepository.js';
import * as jobsRepository from '../repositories/jobsRepository.js';
import { initSse, sendSse, startSseHeartbeat } from '../utils/sse.js';
import { SEARCH_STEPS } from './searchService.js';
import { REPORT_STEPS } from './reportService.js';

async function latestJob(assessmentId, kind) {
  return jobsRepository.getLatest(assessmentId, kind);
}

/**
 * SSE for search progress with replay + heartbeat.
 * Note: uses a direct SELECT for the latest job id only; event data still goes through repositories.
 */
export async function streamSearchProgress(req, res, assessmentId) {
  await assessmentsRepository.get(assessmentId);
  initSse(res);
  startSseHeartbeat(res, 15_000);

  let lastEventId = 0;
  const job = await latestJob(assessmentId, 'search');
  if (!job) {
    sendSse(res, 'error', { message: 'No search job found' });
    res.end();
    return;
  }

  const totalCount = SEARCH_STEPS.length;

  async function flush() {
    const events = await jobsRepository.eventsSince(job.id, lastEventId);
    for (const ev of events) {
      lastEventId = Number(ev.id);
      const idx = SEARCH_STEPS.findIndex((s) => s.key === ev.stepKey);
      const pct = idx >= 0 ? Math.round(((idx + 1) / totalCount) * 100) : 0;
      sendSse(res, 'step', {
        key: ev.stepKey,
        label: ev.label,
        foundValue: ev.foundValue,
        pct,
        id: ev.id,
      });
    }

    // Refresh job + attach pct from job row when possible
    const fresh = await latestJob(assessmentId, 'search');
    if (fresh?.status === 'done') {
      const all = await jobsRepository.eventsSince(job.id, 0);
      const found = all.filter((e) => e.foundValue).length;
      sendSse(res, 'done', { foundCount: found, totalCount });
      res.end();
      return true;
    }
    if (fresh?.status === 'failed') {
      sendSse(res, 'error', { message: fresh.error || 'Search failed' });
      res.end();
      return true;
    }
    return false;
  }

  // Replay immediately
  if (await flush()) return;

  const timer = setInterval(() => {
    void (async () => {
      try {
        if (res.writableEnded) {
          clearInterval(timer);
          return;
        }
        if (await flush()) clearInterval(timer);
      } catch (err) {
        sendSse(res, 'error', { message: err.message || 'Progress error' });
        clearInterval(timer);
        res.end();
      }
    })();
  }, process.env.NODE_ENV === 'test' ? 20 : 200);

  req.on('close', () => clearInterval(timer));
}

export async function streamReportProgress(req, res, assessmentId) {
  await assessmentsRepository.get(assessmentId);
  initSse(res);
  startSseHeartbeat(res, 15_000);

  let lastEventId = 0;
  const job = await latestJob(assessmentId, 'report');
  if (!job) {
    sendSse(res, 'error', { message: 'No report job found' });
    res.end();
    return;
  }

  async function flush() {
    const events = await jobsRepository.eventsSince(job.id, lastEventId);
    for (const ev of events) {
      lastEventId = Number(ev.id);
      if (ev.stepKey === 'summaryReady') {
        sendSse(res, 'summaryReady', { ok: true });
      } else {
        sendSse(res, 'step', {
          key: ev.stepKey,
          label: ev.label,
          foundValue: ev.foundValue,
          pct: null,
          id: ev.id,
        });
      }
    }
    const fresh = await latestJob(assessmentId, 'report');
    if (fresh?.status === 'done') {
      sendSse(res, 'done', { ok: true, steps: REPORT_STEPS.length });
      res.end();
      return true;
    }
    if (fresh?.status === 'failed') {
      sendSse(res, 'error', { message: fresh.error || 'Report failed' });
      res.end();
      return true;
    }
    return false;
  }

  if (await flush()) return;

  const timer = setInterval(() => {
    void (async () => {
      try {
        if (res.writableEnded) {
          clearInterval(timer);
          return;
        }
        if (await flush()) clearInterval(timer);
      } catch (err) {
        sendSse(res, 'error', { message: err.message || 'Progress error' });
        clearInterval(timer);
        res.end();
      }
    })();
  }, process.env.NODE_ENV === 'test' ? 20 : 200);

  req.on('close', () => clearInterval(timer));
}
