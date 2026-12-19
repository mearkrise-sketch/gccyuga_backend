import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  baseShiftAllowancePct,
  buildDefaultInputs,
  calculateGccModel,
  coverageAddOnPct,
  defaultCostToday,
  getDomainMix,
  indiaGccCost,
  indiaSites,
  readinessBand,
  shiftFactor,
  staffCostScale,
  tzGapHours,
} from '../src/engine/gccModel.js';
import { usdM } from '../src/engine/presenter.js';

const root = dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(readFileSync(join(root, 'fixtures/golden.json'), 'utf8'));
const D = golden.defaults;

describe('golden test: Crestview Financial (spec 6.6)', () => {
  const result = calculateGccModel({
    profile: golden.profile,
    settings: golden.settings,
    inputs: golden.inputs,
    defaults: D,
  });

  it.each(golden.expected.rows)(
    '$functionId row matches the specification',
    (exp) => {
      const r = result.rows.find((x) => x.functionId === exp.functionId);
      expect(r).toBeTruthy();
      expect(r.people).toBe(exp.people);
      expect(Math.round(r.costTodayK)).toBe(exp.costTodayK);
      expect(r.sharePct).toBe(exp.sharePct);
      expect(r.toIndia).toBe(exp.toIndia);
      expect(Math.round(r.savingPct)).toBe(exp.savingPct);
      expect(usdM(r.savingK, exp.functionId === 'cs' ? 2 : 1)).toBe(exp.savingUsdM);
    },
  );

  it('totals: 637 roles, US$37.9 m, 58%, two-city hub', () => {
    expect(result.totals.people).toBe(1102);
    expect(result.totals.toIndia).toBe(637);
    expect(usdM(result.totals.costTodayK)).toBe(108.1);
    expect(Math.round(result.totals.savingPct)).toBe(58);
    expect(usdM(result.totals.savingK)).toBe(37.9);
    expect(result.totals.readinessBand).toBe('hub');
    expect(result.totals.sites).toBe(2);
    expect(result.shiftAllowancePct).toBe(22);
  });
});

describe('readiness edges', () => {
  it.each([
    [24, 'partner', 0],
    [25, 'one-city', 1],
    [74, 'one-city', 1],
    [75, 'two-cities', 2],
    [299, 'two-cities', 2],
    [300, 'hub', 2],
  ])('roles %i → %s / sites %i', (roles, band, sites) => {
    expect(readinessBand(roles, D)).toBe(band);
    expect(indiaSites(roles, D)).toBe(sites);
  });
});

describe('core rules', () => {
  it('time-zone gap and shift allowance', () => {
    expect(tzGapHours(-5)).toBe(10.5);
    expect(baseShiftAllowancePct(D, 10.5)).toBe(18);
    expect(baseShiftAllowancePct(D, 8)).toBe(18);
    expect(baseShiftAllowancePct(D, 5.5)).toBe(8);
    expect(baseShiftAllowancePct(D, 3.5)).toBe(0);
    expect(coverageAddOnPct(D, 'biz')).toBe(0);
    expect(coverageAddOnPct(D, 'ext')).toBe(4);
    expect(coverageAddOnPct(D, '247')).toBe(8);
    expect(shiftFactor(22, 0.25)).toBeCloseTo(1.055, 6);
    expect(indiaGccCost(45, 12, 1.055)).toBeCloseTo(53.172, 3);
  });

  it('own-staff and vendor costs', () => {
    const ctx = { allowancePct: 22, vendorMarginPct: 30, staffCostScale: 1 };
    expect(defaultCostToday(D, 'it', 'own', 'us', ctx)).toBeCloseTo(136.5, 6);
    expect(defaultCostToday(D, 'risk', 'own', 'uk', ctx)).toBeCloseTo(97.75, 6);
    expect(defaultCostToday(D, 'cs', 'vendor', 'in', ctx)).toBeCloseTo(20 * 1.132 * 1.3, 6);
    expect(defaultCostToday(D, 'cs', 'vendor', 'ph', ctx)).toBeCloseTo(20 * 1.132 * 1.5, 6);
  });

  it('staff-cost scaling', () => {
    expect(staffCostScale(D, 302.4, 2400, [{ countryCode: 'us', people: 2400 }], 'us')).toBeCloseTo(
      1.2,
      6,
    );
    expect(staffCostScale(D, null, 2400, [], 'us')).toBe(1);
  });
});

describe('scenarios', () => {
  it('vendor-only company', () => {
    const inputs = [
      {
        functionId: 'cs',
        sourceKind: 'vendor',
        sourceCountry: 'in',
        people: 100,
        costOverrideK: null,
        sharePct: 55,
      },
    ];
    const result = calculateGccModel({
      profile: { employees: 100 },
      settings: {
        domain: 'bfs',
        coverage: 'biz',
        overheadPct: 12,
        vendorMarginPct: 30,
        hqGapHours: 10.5,
        staffCostScale: 1,
      },
      inputs,
      defaults: D,
    });
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].sourceKind).toBe('vendor');
    expect(result.rows[0].toIndia).toBe(55);
    expect(result.totals.savingK).toBeGreaterThan(0);
  });

  it('24 x 7 coverage increases shift allowance', () => {
    const settings = { ...golden.settings, coverage: '247' };
    const result = calculateGccModel({
      profile: golden.profile,
      settings,
      inputs: golden.inputs,
      defaults: D,
    });
    // 18 base + 8 addon = 26
    expect(result.shiftAllowancePct).toBe(26);
    expect(result.totals.savingK).toBeLessThan(
      calculateGccModel({
        profile: golden.profile,
        settings: golden.settings,
        inputs: golden.inputs,
        defaults: D,
      }).totals.savingK,
    );
  });

  it('HQ under 4 hours from India → 0% base allowance', () => {
    const result = calculateGccModel({
      profile: golden.profile,
      settings: { ...golden.settings, hqGapHours: 2.5, coverage: 'biz' },
      inputs: golden.inputs,
      defaults: D,
    });
    expect(result.shiftAllowancePct).toBe(0);
    expect(result.rows[0].shiftFactor).toBe(1);
  });

  it('staff-cost scaling raises own-staff costs', () => {
    const base = calculateGccModel({
      profile: golden.profile,
      settings: golden.settings,
      inputs: golden.inputs,
      defaults: D,
    });
    const scaled = calculateGccModel({
      profile: { ...golden.profile, staffCostsUsdM: 302.4 },
      settings: { ...golden.settings, staffCostScale: undefined },
      inputs: golden.inputs,
      defaults: D,
    });
    const own = scaled.rows.find((r) => r.sourceKind === 'own');
    const ownBase = base.rows.find((r) => r.functionId === own.functionId);
    expect(own.costTodayK / ownBase.costTodayK).toBeCloseTo(1.2, 5);
  });

  it('excluded / 0% share rows contribute no India roles', () => {
    const inputs = buildDefaultInputs(D, golden.profile, golden.settings, golden.settings.sourceOverrides).map(
      (r) => (r.functionId === 'sales' ? { ...r, sharePct: 0 } : r),
    );
    const result = calculateGccModel({
      profile: golden.profile,
      settings: golden.settings,
      inputs,
      defaults: D,
    });
    const sales = result.rows.find((r) => r.functionId === 'sales');
    expect(sales.toIndia).toBe(0);
    expect(sales.savingK).toBe(0);
    expect(result.totals.toIndia).toBe(637 - 32);
  });

  it("'other' domain uses industry average mix", () => {
    const other = getDomainMix(D, 'other');
    // computed average path when domain === 'other' (not the seeded other rows)
    // getDomainMix for 'other' recomputes from six industries — override by calling with domain other
    expect(other.it.pct).toBeCloseTo(13.3, 1);
    expect(getDomainMix(D, 'tech').it.pct).toBe(35);
  });
});
