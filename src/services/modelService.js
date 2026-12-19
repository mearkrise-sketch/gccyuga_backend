import {
  buildDefaultInputs,
  calculateGccModel,
  normalizeDefaults,
  staffCostScale,
} from '../engine/gccModel.js';
import * as assessmentsRepository from '../repositories/assessmentsRepository.js';
import * as defaultsRepository from '../repositories/defaultsRepository.js';

async function loadDefaultsForAssessment(assessment) {
  const raw = await defaultsRepository.getVersion(assessment.defaultsVersion);
  return normalizeDefaults(raw);
}

function profileFromAssessment(a, profile) {
  return {
    businessDomain: a.businessDomain || 'other',
    employees: a.employees || 0,
    hqCountry: a.hqCountry || 'us',
    hqGapHours: a.hqGapHours != null ? Number(a.hqGapHours) : 10.5,
    coverage: a.coverage || 'biz',
    countries: (profile.countries || []).map((c) => ({
      countryCode: c.countryCode,
      people: c.people,
    })),
    staffCostsUsdM:
      a.staffCostsValue != null ? Number(a.staffCostsValue) / 1e6 : null,
    revenueValue: a.revenueValue != null ? Number(a.revenueValue) : null,
    offshore: profile.offshore
      ? {
          kind: profile.offshore.kind,
          functionId: profile.offshore.vendorWork || 'cs',
          vendorPeople: profile.offshore.vendorPeople || 0,
        }
      : null,
  };
}

function settingsFromAssessment(a, defaults, profile) {
  const p = profileFromAssessment(a, profile);
  return {
    domain: a.businessDomain || 'other',
    coverage: a.coverage || 'biz',
    overheadPct: defaults.overheadPct,
    vendorMarginPct: defaults.vendorMarginPct,
    hqGapHours: p.hqGapHours,
    hqCountry: p.hqCountry,
    staffCostScale: staffCostScale(
      defaults,
      p.staffCostsUsdM,
      p.employees,
      p.countries,
      p.hqCountry,
    ),
  };
}

function toSavePayload(settings, inputs, result) {
  return {
    settings: {
      domain: settings.domain,
      coverage: settings.coverage,
      overhead_pct: settings.overheadPct,
      vendor_margin_pct: settings.vendorMarginPct,
    },
    inputs: inputs.map((r) => ({
      function_id: r.functionId,
      source_kind: r.sourceKind,
      source_country: r.sourceCountry,
      people_override: r.people,
      cost_override_k: r.costOverrideK,
      share_pct: r.sharePct,
    })),
    results: result.rows.map((r) => ({
      function_id: r.functionId,
      people: r.people,
      cost_today_k: r.costTodayK,
      gcc_cost_k: r.gccCostK,
      saving_per_person_k: r.savingPerPersonK,
      saving_pct: r.savingPct,
      to_india: r.toIndia,
      stay: r.stay,
      saving_k: r.savingK,
      kind_label: r.kindLabel,
    })),
    totals: {
      people: result.totals.people,
      cost_today_k: result.totals.costTodayK,
      to_india: result.totals.toIndia,
      saving_k: result.totals.savingK,
      saving_pct: result.totals.savingPct,
      readiness_band: result.totals.readinessBand,
      sites: result.totals.sites,
      saving_pct_of_revenue: result.totals.savingPctOfRevenue,
    },
  };
}

export async function getModel(id) {
  const a = await assessmentsRepository.get(id);
  const profile = await assessmentsRepository.getProfile(id);
  let model = await assessmentsRepository.getModel(id);
  const defaults = await loadDefaultsForAssessment(a);

  if (!model.settings || !model.totals) {
    const p = profileFromAssessment(a, profile);
    const settings = settingsFromAssessment(a, defaults, profile);
    const inputs = buildDefaultInputs(defaults, p, settings);
    const result = calculateGccModel({ profile: p, settings, inputs, defaults });
    const payload = toSavePayload(settings, inputs, result);
    model = await assessmentsRepository.saveModel(
      id,
      payload.settings,
      payload.inputs,
      payload.results,
      payload.totals,
    );
    if (a.status === 'profile') {
      await assessmentsRepository.setStatus(id, 'model');
    }
  }

  return {
    settings: model.settings,
    inputs: model.inputs,
    results: model.results,
    totals: model.totals,
    defaultsVersion: a.defaultsVersion,
  };
}

export async function saveModel(id, body) {
  const a = await assessmentsRepository.get(id);
  const profile = await assessmentsRepository.getProfile(id);
  const defaults = await loadDefaultsForAssessment(a);
  const p = profileFromAssessment(a, profile);

  const settings = {
    domain: body.settings?.domain || a.businessDomain || 'other',
    coverage: body.settings?.coverage || a.coverage || 'biz',
    overheadPct: Number(body.settings?.overheadPct ?? defaults.overheadPct),
    vendorMarginPct: Number(body.settings?.vendorMarginPct ?? defaults.vendorMarginPct),
    hqGapHours: Number(body.settings?.hqGapHours ?? a.hqGapHours ?? 10.5),
    hqCountry: body.settings?.hqCountry || a.hqCountry || 'us',
    staffCostScale: staffCostScale(
      defaults,
      p.staffCostsUsdM,
      p.employees,
      p.countries,
      a.hqCountry || 'us',
    ),
  };

  const inputs = (body.inputs || []).map((r) => ({
    functionId: r.functionId,
    sourceKind: r.sourceKind,
    sourceCountry: r.sourceCountry,
    people: r.people ?? r.peopleOverride ?? 0,
    costOverrideK: r.costOverrideK ?? null,
    sharePct: r.sharePct ?? 0,
  }));

  const result = calculateGccModel({ profile: p, settings, inputs, defaults });
  const payload = toSavePayload(settings, inputs, result);
  const saved = await assessmentsRepository.saveModel(
    id,
    payload.settings,
    payload.inputs,
    payload.results,
    payload.totals,
  );

  // Keep assessment coverage/domain in sync when model settings change
  await assessmentsRepository.updateCompany(id, {
    companyName: a.companyName,
    businessDomain: settings.domain,
    hqCity: a.hqCity,
    hqCountry: settings.hqCountry,
    hqTz: a.hqTz,
    hqGapHours: settings.hqGapHours,
    coverage: settings.coverage,
    revenueValue: a.revenueValue,
    revenueCurrency: a.revenueCurrency,
    revenueYear: a.revenueYear,
    opexValue: a.opexValue,
    staffCostsValue: a.staffCostsValue,
    employees: a.employees,
  });
  await assessmentsRepository.setStatus(id, 'model');

  return {
    rows: result.rows,
    totals: result.totals,
    defaultsVersion: a.defaultsVersion,
    saved,
  };
}

export async function resetModel(id) {
  const a = await assessmentsRepository.get(id);
  const profile = await assessmentsRepository.getProfile(id);
  const defaults = await loadDefaultsForAssessment(a);
  const p = profileFromAssessment(a, profile);
  const settings = settingsFromAssessment(a, defaults, profile);
  const inputs = buildDefaultInputs(defaults, p, settings);
  return saveModel(id, {
    settings: {
      domain: settings.domain,
      coverage: settings.coverage,
      overheadPct: settings.overheadPct,
      vendorMarginPct: settings.vendorMarginPct,
      hqGapHours: settings.hqGapHours,
      hqCountry: settings.hqCountry,
    },
    inputs,
  });
}
