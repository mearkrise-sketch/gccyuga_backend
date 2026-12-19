import { callOne, callRows } from './call.js';

export function getSearchCache(domain, maxAgeDays = 30) {
  return callOne('sp_search_cache_get', [domain, maxAgeDays]);
}

export function putSearchCache(domain, json) {
  return callOne('sp_search_cache_put', [
    domain,
    typeof json === 'string' ? json : JSON.stringify(json),
  ]);
}

export function createJob(id, assessmentId, kind) {
  return callOne('sp_job_create', [id, assessmentId, kind]);
}

export function addEvent(jobId, step, label, value, pct) {
  return callOne('sp_job_event_add', [jobId, step, label, value ?? null, pct ?? null]);
}

export function eventsSince(jobId, afterId = 0) {
  return callRows('sp_job_events_since', [jobId, afterId]);
}

export function finishJob(jobId, status, error = null) {
  return callOne('sp_job_finish', [jobId, status, error]);
}

export function getLatest(assessmentId, kind) {
  return callOne('sp_job_get_latest', [assessmentId, kind]);
}
