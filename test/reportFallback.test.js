import { describe, expect, it } from 'vitest';
import { fallbackDetail, fallbackDetailSections } from '../src/jobs/reportJob.js';

describe('report fallback detail', () => {
  const assessment = {
    companyName: 'Q + Co Design',
    websiteDomain: 'qandcodesign.com.au',
    businessDomain: 'other',
    hqCity: 'Sydney',
    hqCountry: 'au',
    employees: 100,
  };
  const fixed = {
    people: 40,
    toIndia: 24,
    savingK: 1200,
    savingPct: 55,
    savingPctRounded: 55,
    savingUsdM: 1.2,
    sites: 1,
    costTodayK: 2800,
    readinessBand: 'one_city',
  };

  it('returns all 12 titled sections without pending-validation placeholders', () => {
    const sections = fallbackDetailSections(assessment, fixed);
    expect(sections).toHaveLength(12);
    expect(sections.map((s) => s.num)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const s of sections) {
      expect(s.title.length).toBeGreaterThan(3);
      expect(s.markdown).not.toMatch(/pending validation/i);
      expect(s.markdown.length).toBeGreaterThan(40);
    }
    expect(sections[0].markdown).toContain('Q + Co Design');
    expect(sections[0].markdown).toContain('24');
    expect(sections[1].markdown).toContain('qandcodesign.com.au');
  });

  it('fallbackDetail wraps sections', () => {
    const detail = fallbackDetail(assessment, fixed);
    expect(detail.sections).toHaveLength(12);
  });
});
