/**
 * GCCYuga calculation engine — pure functions, no I/O.
 * Formulas follow functional spec §§6.1–6.5. Full precision; round only in the presenter.
 */

export const FUNCTION_IDS = ['it', 'data', 'fin', 'hr', 'cs', 'risk', 'proc', 'sales'];
export const DOMAIN_IDS = ['bfs', 'ins', 'ret', 'mfg', 'tech', 'hls', 'other'];
export const INDIA_UTC_OFFSET = 5.5;

/** Hours between a UTC offset and India, always positive. */
export function tzGapHours(utcOffset) {
  return Math.abs(INDIA_UTC_OFFSET - utcOffset);
}

/**
 * @param {import('./types.js').NormalizedDefaults} defaults
 * @param {number} gapHours
 */
export function baseShiftAllowancePct(defaults, gapHours) {
  const rules = [...(defaults.shiftRules || [])].sort(
    (a, b) => Number(a.gapMinHours) - Number(b.gapMinHours),
  );
  for (const rule of rules) {
    const min = Number(rule.gapMinHours);
    const max = rule.gapMaxHours == null ? null : Number(rule.gapMaxHours);
    if (gapHours >= min && (max == null || gapHours < max)) {
      return Number(rule.basePct);
    }
  }
  // Fallback matching spec 6.3 if rules missing
  if (gapHours >= 8) return 18;
  if (gapHours >= 4) return 8;
  return 0;
}

/**
 * @param {import('./types.js').NormalizedDefaults} defaults
 * @param {string} coverage
 */
export function coverageAddOnPct(defaults, coverage) {
  const row = (defaults.coverageAddons || []).find((c) => c.coverage === coverage);
  if (row) return Number(row.addonPct);
  if (coverage === 'ext') return 4;
  if (coverage === '247') return 8;
  return 0;
}

export function shiftAllowancePct(defaults, gapHours, coverage) {
  return baseShiftAllowancePct(defaults, gapHours) + coverageAddOnPct(defaults, coverage);
}

/** shift factor = 1 + (allowance% / 100) × live share */
export function shiftFactor(allowancePct, liveShare) {
  return 1 + (allowancePct / 100) * liveShare;
}

/** India GCC cost per person (US$k / yr) */
export function indiaGccCost(indiaCostK, overheadPct, factor) {
  return indiaCostK * (1 + overheadPct / 100) * factor;
}

export function getFunction(defaults, functionId) {
  const fn = (defaults.functions || []).find((f) => f.functionId === functionId);
  if (!fn) throw new Error(`Unknown function: ${functionId}`);
  return fn;
}

export function getCountry(defaults, countryCode) {
  const c = (defaults.countries || []).find((x) => x.countryCode === countryCode);
  if (!c) throw new Error(`Unknown country: ${countryCode}`);
  return c;
}

/**
 * Domain mix for a business domain. "other" = mean of the six named industries
 * (GCC share rounded to 5% steps), matching the frontend prototype.
 */
export function getDomainMix(defaults, domain) {
  const rows = defaults.domainMix || [];
  if (domain !== 'other') {
    /** @type {Record<string, { pct: number, share: number }>} */
    const out = {};
    for (const r of rows.filter((x) => x.domain === domain)) {
      out[r.functionId] = {
        pct: Number(r.shareOfEmployeesPct),
        share: Number(r.gccSharePct),
      };
    }
    return out;
  }

  const named = ['bfs', 'ins', 'ret', 'mfg', 'tech', 'hls'];
  /** @type {Record<string, { pct: number, share: number }>} */
  const out = {};
  for (const fnId of FUNCTION_IDS) {
    let pct = 0;
    let share = 0;
    for (const d of named) {
      const row = rows.find((x) => x.domain === d && x.functionId === fnId);
      pct += Number(row?.shareOfEmployeesPct || 0);
      share += Number(row?.gccSharePct || 0);
    }
    out[fnId] = {
      pct: Math.round((pct / named.length) * 10) / 10,
      share: Math.round(share / named.length / 5) * 5,
    };
  }
  return out;
}

/**
 * Default cost today per person (US$k / yr).
 * Own: country × factor × staffCostScale
 * India vendor: India cost × shift × (1 + margin)
 * Philippines vendor: India cost × shift × phVendorFactor
 */
export function defaultCostToday(defaults, functionId, sourceKind, sourceCountry, ctx) {
  const fn = getFunction(defaults, functionId);
  const indiaCost = Number(fn.indiaCostK);
  if (sourceKind === 'own') {
    return Number(getCountry(defaults, sourceCountry).avgCostK) * Number(fn.costFactor) * ctx.staffCostScale;
  }
  const factor = shiftFactor(ctx.allowancePct, Number(fn.liveShare));
  if (sourceCountry === 'in') {
    return indiaCost * factor * (1 + ctx.vendorMarginPct / 100);
  }
  if (sourceCountry === 'ph') {
    return indiaCost * factor * Number(defaults.phVendorFactor || 1.5);
  }
  // Other vendor locations: treat like Philippines factor if marked vendor, else margin
  const country = getCountry(defaults, sourceCountry);
  if (country.isVendorLocation) {
    return indiaCost * factor * Number(defaults.phVendorFactor || 1.5);
  }
  return indiaCost * factor * (1 + ctx.vendorMarginPct / 100);
}

export function readinessBand(roles, defaults = {}) {
  const partner = Number(defaults.thresholdPartner ?? 25);
  const twoCities = Number(defaults.thresholdTwoCities ?? 75);
  const hub = Number(defaults.thresholdHub ?? 300);
  if (roles < partner) return 'partner';
  if (roles < twoCities) return 'one-city';
  if (roles < hub) return 'two-cities';
  return 'hub';
}

/** Numeric India site count for persistence: 0 partner, 1 one-city, 2 two-city/hub. */
export function indiaSites(roles, defaults = {}) {
  const partner = Number(defaults.thresholdPartner ?? 25);
  const twoCities = Number(defaults.thresholdTwoCities ?? 75);
  if (roles < partner) return 0;
  if (roles < twoCities) return 1;
  return 2;
}

/**
 * Staff-cost scale: (staff costs US$m × 1000 / employees) / headcount-weighted country avg (US$k).
 */
export function staffCostScale(defaults, staffCostsUsdM, employees, countries, hqCountry) {
  if (!staffCostsUsdM || staffCostsUsdM <= 0 || !employees || employees <= 0) return 1;
  let weighted = 0;
  let total = 0;
  for (const c of countries || []) {
    if (!c.people || c.people <= 0) continue;
    weighted += Number(getCountry(defaults, c.countryCode).avgCostK) * c.people;
    total += c.people;
  }
  const average =
    total > 0 ? weighted / total : Number(getCountry(defaults, hqCountry).avgCostK);
  const implied = (staffCostsUsdM * 1000) / employees;
  return implied / average;
}

/**
 * Build default model row inputs from profile + defaults (S4).
 */
export function buildDefaultInputs(defaults, profile, settings, sourceOverrides = {}) {
  const domain = settings.domain || profile.businessDomain || 'other';
  const mix = getDomainMix(defaults, domain);
  const hq = settings.hqCountry || profile.hqCountry || 'us';
  const employees = Number(profile.employees || 0);
  const vendor = profile.offshore || null;

  return FUNCTION_IDS.map((functionId) => {
    const entry = mix[functionId] || { pct: 0, share: 0 };
    let sourceKind = 'own';
    let sourceCountry = hq;
    let people = Math.round((employees * entry.pct) / 100);

    const override = sourceOverrides[functionId];
    if (override) {
      sourceKind = override.sourceKind;
      sourceCountry = override.sourceCountry;
    }

    if (
      vendor &&
      vendor.functionId === functionId &&
      (vendor.kind === 'vendor_india' || vendor.kind === 'vendor_other')
    ) {
      sourceKind = 'vendor';
      sourceCountry = vendor.kind === 'vendor_india' ? 'in' : 'ph';
      if (vendor.vendorPeople > 0) people = vendor.vendorPeople;
    }

    return {
      functionId,
      sourceKind,
      sourceCountry,
      people,
      costOverrideK: null,
      sharePct: entry.share,
    };
  });
}

/**
 * Compute one function row (full precision).
 */
export function computeRow(defaults, settings, row, staffScale) {
  const fn = getFunction(defaults, row.functionId);
  const gap = Number(settings.hqGapHours);
  const coverage = settings.coverage || 'biz';
  const overheadPct = Number(settings.overheadPct ?? defaults.overheadPct);
  const vendorMarginPct = Number(settings.vendorMarginPct ?? defaults.vendorMarginPct);
  const allowancePct = shiftAllowancePct(defaults, gap, coverage);
  const factor = shiftFactor(allowancePct, Number(fn.liveShare));

  const defaultCost = defaultCostToday(
    defaults,
    row.functionId,
    row.sourceKind,
    row.sourceCountry,
    { allowancePct, vendorMarginPct, staffCostScale: staffScale },
  );

  const costToday =
    row.costOverrideK != null && row.costOverrideK !== undefined
      ? Number(row.costOverrideK)
      : defaultCost;
  const gccCost = indiaGccCost(Number(fn.indiaCostK), overheadPct, factor);
  const savingPerPerson = costToday - gccCost;
  const people = Math.max(0, Math.round(Number(row.people ?? row.peopleOverride ?? 0)));
  const share = Math.min(100, Math.max(0, Number(row.sharePct ?? 0)));
  const toIndia = Math.round((people * share) / 100);
  const stay = people - toIndia;
  const savingK = toIndia * savingPerPerson;

  return {
    functionId: row.functionId,
    sourceKind: row.sourceKind,
    sourceCountry: row.sourceCountry,
    people,
    costTodayK: costToday,
    defaultCostK: defaultCost,
    shiftFactor: factor,
    gccCostK: gccCost,
    savingPerPersonK: savingPerPerson,
    savingPct: costToday > 0 ? (savingPerPerson / costToday) * 100 : 0,
    toIndia,
    stay,
    savingK,
    costTodayTotalK: people * costToday,
    sharePct: share,
    kindLabel: kindLabel(row.sourceKind, row.sourceCountry),
  };
}

function kindLabel(sourceKind, sourceCountry) {
  if (sourceKind === 'vendor') {
    if (sourceCountry === 'in') return 'Vendor · India';
    if (sourceCountry === 'ph') return 'Vendor · Philippines';
    return `Vendor · ${sourceCountry}`;
  }
  return `Own · ${String(sourceCountry).toUpperCase()}`;
}

/**
 * Authoritative GCC model calculation.
 *
 * @param {{
 *   profile?: object,
 *   settings: object,
 *   inputs?: object[],
 *   defaults: object,
 * }} args
 * @returns {{ rows: object[], totals: object, shiftAllowancePct: number }}
 */
export function calculateGccModel({ profile = {}, settings = {}, inputs, defaults }) {
  if (!defaults) throw new Error('defaults are required');

  const mergedSettings = {
    domain: settings.domain || profile.businessDomain || 'other',
    coverage: settings.coverage || profile.coverage || 'biz',
    overheadPct: Number(settings.overheadPct ?? defaults.overheadPct ?? 12),
    vendorMarginPct: Number(settings.vendorMarginPct ?? defaults.vendorMarginPct ?? 30),
    hqGapHours: Number(
      settings.hqGapHours ?? profile.hqGapHours ?? 0,
    ),
    hqCountry: settings.hqCountry || profile.hqCountry || 'us',
  };

  const staffScale =
    settings.staffCostScale != null
      ? Number(settings.staffCostScale)
      : staffCostScale(
          defaults,
          profile.staffCostsUsdM ??
            (profile.staffCostsValue != null ? Number(profile.staffCostsValue) / 1e6 : null),
          Number(profile.employees || 0),
          profile.countries || [],
          mergedSettings.hqCountry,
        );

  const rowsIn =
    Array.isArray(inputs) && inputs.length > 0
      ? inputs
      : buildDefaultInputs(defaults, profile, mergedSettings, settings.sourceOverrides || {});

  const allRows = rowsIn.map((r) => computeRow(defaults, mergedSettings, r, staffScale));

  let people = 0;
  let costTodayK = 0;
  let toIndia = 0;
  let savingK = 0;
  let movedCostK = 0;
  for (const r of allRows) {
    people += r.people;
    costTodayK += r.costTodayTotalK;
    toIndia += r.toIndia;
    savingK += r.savingK;
    movedCostK += r.toIndia * r.costTodayK;
  }

  const revenueValue = profile.revenueValue != null ? Number(profile.revenueValue) : null;
  // revenue may be absolute currency; savingK is US$k → saving US$ = savingK * 1000
  let savingPctOfRevenue = null;
  if (revenueValue != null && revenueValue > 0) {
    savingPctOfRevenue = ((savingK * 1000) / revenueValue) * 100;
  }

  const band = readinessBand(toIndia, defaults);
  const sites = indiaSites(toIndia, defaults);

  return {
    rows: allRows,
    totals: {
      people,
      costTodayK,
      toIndia,
      savingK,
      savingPct: movedCostK > 0 ? (savingK / movedCostK) * 100 : 0,
      readinessBand: band,
      sites,
      savingPctOfRevenue,
    },
    shiftAllowancePct: shiftAllowancePct(defaults, mergedSettings.hqGapHours, mergedSettings.coverage),
  };
}

/**
 * Normalize repository defaults shape into the engine shape.
 * @param {object} repo — output of defaultsRepository.getCurrent()
 */
export function normalizeDefaults(repo) {
  const v = repo.version || {};
  return {
    version: Number(v.version),
    overheadPct: Number(v.overheadPct),
    vendorMarginPct: Number(v.vendorMarginPct),
    phVendorFactor: Number(v.phVendorFactor),
    thresholdPartner: Number(v.thresholdPartner),
    thresholdTwoCities: Number(v.thresholdTwoCities),
    thresholdHub: Number(v.thresholdHub),
    effectiveFrom: v.effectiveFrom,
    functions: (repo.functions || []).map((f) => ({
      functionId: f.functionId,
      name: f.name,
      description: f.description,
      costFactor: Number(f.costFactor),
      indiaCostK: Number(f.indiaCostK),
      liveShare: Number(f.liveShare),
      sortOrder: Number(f.sortOrder),
    })),
    countries: (repo.countries || []).map((c) => ({
      countryCode: c.countryCode,
      name: c.name,
      tzName: c.tzName,
      avgCostK: Number(c.avgCostK),
      isVendorLocation: Boolean(c.isVendorLocation),
    })),
    domainMix: (repo.domainMix || []).map((m) => ({
      domain: m.domain,
      functionId: m.functionId,
      shareOfEmployeesPct: Number(m.shareOfEmployeesPct),
      gccSharePct: Number(m.gccSharePct),
    })),
    shiftRules: (repo.shiftRules || []).map((r) => ({
      gapMinHours: Number(r.gapMinHours),
      gapMaxHours: r.gapMaxHours == null ? null : Number(r.gapMaxHours),
      basePct: Number(r.basePct),
    })),
    coverageAddons: (repo.coverageAddons || []).map((c) => ({
      coverage: c.coverage,
      addonPct: Number(c.addonPct),
    })),
  };
}
