import { callOne } from './call.js';

export function create(assessmentId, leadId, promptVersion, defaultsVersion, provider, model) {
  return callOne('sp_report_create', [
    assessmentId,
    leadId,
    promptVersion,
    defaultsVersion,
    provider,
    model,
  ]);
}

export function setSummary(reportId, md) {
  return callOne('sp_report_set_summary', [reportId, md]);
}

export function setDetail(reportId, json) {
  return callOne('sp_report_set_detail', [
    reportId,
    typeof json === 'string' ? json : JSON.stringify(json),
  ]);
}

export function setFiles(reportId, pptx, pdf) {
  return callOne('sp_report_set_files', [reportId, pptx, pdf]);
}

export function setStatus(reportId, status) {
  return callOne('sp_report_set_status', [reportId, status]);
}

export function getSummary(assessmentId) {
  return callOne('sp_report_get_summary', [assessmentId]);
}

export function get(reportId) {
  return callOne('sp_report_get', [reportId]);
}

export function logDownload(reportId, format, userId) {
  return callOne('sp_report_download_log', [reportId, format, userId]);
}

export function markEmailed(reportId, userId) {
  return callOne('sp_report_mark_emailed', [reportId, userId]);
}

export function unmarkEmailed(reportId, userId) {
  return callOne('sp_report_unmark_emailed', [reportId, userId]);
}
