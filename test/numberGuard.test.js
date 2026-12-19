import { describe, expect, it } from 'vitest';
import {
  buildAllowedNumbers,
  checkNumbers,
  guardAiText,
} from '../src/reports/numberGuard.js';

const engine = {
  totals: {
    people: 120,
    toIndia: 48,
    savingK: 2100,
    savingPct: 42.7,
    sites: 1,
    costTodayK: 4800,
    savingPctOfRevenue: 1.2,
  },
  rows: [{ toIndia: 20, people: 40, savingK: 900, savingPct: 40, costTodayK: 2000 }],
};

describe('number guard', () => {
  it('accepts text that only uses engine figures', () => {
    const text =
      'Moving 48 of 120 roles saves US$2.1 m a year (43% on roles moved). One site: 1.';
    const result = guardAiText(text, engine);
    expect(result.ok).toBe(true);
    expect(result.mismatches).toEqual([]);
  });

  it('flags invented numbers and lists mismatches', () => {
    const text = 'Moving 48 roles saves US$9.9 m — or maybe 777 roles.';
    const result = guardAiText(text, engine);
    expect(result.ok).toBe(false);
    expect(result.mismatches).toEqual(expect.arrayContaining(['9.9', '777']));
  });

  it('buildAllowedNumbers includes rounded saving % and US$m', () => {
    const allowed = buildAllowedNumbers(engine);
    expect(allowed.has('48')).toBe(true);
    expect(allowed.has('43')).toBe(true); // rounded 42.7
    expect(allowed.has('2.1')).toBe(true); // 2100/1000
  });

  it('checkNumbers ignores comma thousands when value is allowed', () => {
    const allowed = buildAllowedNumbers({
      totals: { people: 1800, toIndia: 48, savingK: 2100, savingPct: 40, sites: 1 },
    });
    // 1800 as 1,800 → extractNumbers strips commas → "1800"
    const { ok } = checkNumbers('Headcount about 1,800 people', allowed);
    expect(ok).toBe(true);
  });
});
