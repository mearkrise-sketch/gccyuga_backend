import { call, callOne } from './call.js';

export function create(id, domain, ipHash, ua) {
  return callOne('sp_assessment_create', [id, domain, ipHash, ua]);
}

export function get(id) {
  return callOne('sp_assessment_get', [id]);
}

export function setStatus(id, status) {
  return callOne('sp_assessment_set_status', [id, status]);
}

export function setInterests(id, json) {
  return callOne('sp_assessment_set_interests', [
    id,
    typeof json === 'string' ? json : JSON.stringify(json),
  ]);
}

export function updateCompany(id, fields) {
  return callOne('sp_assessment_update_company', [
    id,
    fields.companyName ?? null,
    fields.businessDomain ?? null,
    fields.hqCity ?? null,
    fields.hqCountry ?? null,
    fields.hqTz ?? null,
    fields.hqGapHours ?? null,
    fields.coverage ?? null,
    fields.revenueValue ?? null,
    fields.revenueCurrency ?? null,
    fields.revenueYear ?? null,
    fields.opexValue ?? null,
    fields.staffCostsValue ?? null,
    fields.employees ?? null,
  ]);
}

export async function getProfile(id) {
  const [fields, countries, offshore] = await call('sp_profile_get', [id]);
  return {
    fields: fields || [],
    countries: countries || [],
    offshore: offshore?.[0] ?? null,
  };
}

export function upsertField(assessmentId, field) {
  return callOne('sp_profile_upsert_field', [
    assessmentId,
    field.fieldKey,
    field.valueText ?? null,
    field.valueNum ?? null,
    field.unit ?? null,
    field.year ?? null,
    field.sourceUrl ?? null,
    field.sourceTitle ?? null,
    field.confidence ?? null,
    field.isDefault ? 1 : 0,
    field.editedByUser ? 1 : 0,
  ]);
}

export function upsertCountry(assessmentId, country) {
  return callOne('sp_country_upsert', [
    assessmentId,
    country.id ?? null,
    country.countryCode,
    country.tzName ?? null,
    country.gapHours ?? null,
    country.people ?? null,
  ]);
}

export function deleteCountry(assessmentId, countryId) {
  return callOne('sp_country_delete', [assessmentId, countryId]);
}

export function upsertOffshore(assessmentId, offshore) {
  return callOne('sp_offshore_upsert', [
    assessmentId,
    offshore.kind,
    offshore.vendorPeople ?? null,
    offshore.vendorWork ?? null,
    offshore.sourceUrl ?? null,
    offshore.confidence ?? null,
  ]);
}

export async function getModel(id) {
  const [settings, inputs, results, totals] = await call('sp_model_get', [id]);
  return {
    settings: settings?.[0] ?? null,
    inputs: inputs || [],
    results: results || [],
    totals: totals?.[0] ?? null,
  };
}

export async function saveModel(id, settings, inputs, results, totals) {
  const sets = await call('sp_model_save', [
    id,
    JSON.stringify(settings),
    JSON.stringify(inputs),
    JSON.stringify(results),
    JSON.stringify(totals),
  ]);
  return {
    settings: sets[0]?.[0] ?? null,
    inputs: sets[1] || [],
    results: sets[2] || [],
    totals: sets[3]?.[0] ?? null,
  };
}
