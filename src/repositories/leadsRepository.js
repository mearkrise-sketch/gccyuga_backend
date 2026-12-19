import { call, callOne, callRows } from './call.js';

export function create(assessmentId, email, domainMatch, choice) {
  return callOne('sp_lead_create', [assessmentId, email, domainMatch ? 1 : 0, choice]);
}

export function setCall(leadId, details) {
  return callOne('sp_lead_set_call', [
    leadId,
    details.fullName,
    details.role ?? null,
    details.phone ?? null,
    details.company ?? null,
    details.timeframe ?? null,
    details.preferredDay ?? null,
    details.preferredSlot ?? null,
    details.timezone ?? null,
  ]);
}

export function requestReport(leadId) {
  return callOne('sp_lead_request_report', [leadId]);
}

export function remove(leadId, userId) {
  return callOne('sp_lead_delete', [leadId, userId]);
}

export async function adminList(filters = {}) {
  const [rows, totalRows] = await call('sp_admin_leads_list', [
    filters.search ?? null,
    filters.outcome ?? null,
    filters.status ?? null,
    filters.toSendOnly ? 1 : 0,
    filters.page ?? 1,
    filters.pageSize ?? 20,
  ]);
  return { rows: rows || [], total: Number(totalRows?.[0]?.total ?? 0) };
}

export function adminKpis() {
  return callOne('sp_admin_leads_kpis');
}

export async function adminGet(leadId) {
  const [lead, callReq, totals, reports, updates] = await call('sp_admin_lead_get', [leadId]);
  return {
    lead: lead?.[0] ?? null,
    callRequest: callReq?.[0] ?? null,
    totals: totals?.[0] ?? null,
    reports: reports || [],
    updates: updates || [],
  };
}

export function addUpdate(leadId, statusTo, remark, userId) {
  return callOne('sp_lead_update_add', [leadId, statusTo, remark, userId]);
}

export function listUpdates(leadId) {
  return callRows('sp_lead_updates_list', [leadId]);
}
