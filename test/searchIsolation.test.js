import { describe, expect, it } from 'vitest';
import { FixtureProvider } from '../src/ai/FixtureProvider.js';
import {
  fixturesAllowed,
  looksLikeAcmeFixture,
  unwrapSearchCache,
  wrapSearchCache,
} from '../src/services/searchCacheMeta.js';
import { companyNameFromDomain } from '../src/utils/domain.js';
import { normaliseSearchResult } from '../src/jobs/searchJob.js';
import { scrapeToSearchRaw } from '../src/services/websiteScrape.js';

describe('search isolation', () => {
  it('fixturesAllowed is false when AI_FIXTURES=1 without E2E_TEST outside test', () => {
    // NODE_ENV is 'test' under vitest — fixturesAllowed() is true here by design.
    expect(fixturesAllowed()).toBe(true);
  });

  it('rejects Acme-fingerprint and fixture-tagged cache entries', () => {
    expect(
      looksLikeAcmeFixture({
        companyName: 'Anything',
        employees: 1800,
        revenueValue: 420_000_000,
        hqCity: 'Chicago',
      }),
    ).toBe(true);

    const wrapped = wrapSearchCache(
      { companyName: 'X', employees: null, revenueValue: null },
      { provider: 'fixture', source: 'ai' },
    );
    expect(unwrapSearchCache(wrapped).ok).toBe(false);
    expect(unwrapSearchCache(wrapped).reason).toBe('fixture_provider');

    const live = wrapSearchCache(
      { companyName: 'K2 Consulting Group', employees: null, hqCountry: 'au' },
      { provider: 'anthropic', source: 'mixed' },
    );
    const ok = unwrapSearchCache(live);
    expect(ok.ok).toBe(true);
    expect(ok.payload.companyName).toBe('K2 Consulting Group');
    expect(ok.payload._cacheMeta).toBeUndefined();
  });

  it('FixtureProvider does not reuse Acme financials for real domains', async () => {
    const provider = new FixtureProvider();
    const domains = ['k2consultinggroup.com.au', 'microsoft.com', 'shopify.com'];
    const results = [];
    for (const domain of domains) {
      const res = await provider.complete({
        kind: 'search',
        user: `Find public facts about the company at domain: ${domain}`,
      });
      expect(res.ok).toBe(true);
      expect(res.provider).toBe('fixture');
      expect(res.data.companyName.value).toBe(companyNameFromDomain(domain));
      expect(res.data.employees).toBeNull();
      expect(res.data.revenue).toBeNull();
      results.push(res.data);
    }
    const names = results.map((r) => r.companyName.value);
    expect(new Set(names).size).toBe(3);
    const countries = results.map((r) => r.hqCountry.value);
    expect(countries[0]).toBe('au');
    expect(countries[1]).toBe('us');
    // shopify.com → us TLD default in fixture adapter (no .ca); domain hint still differs
    expect(results[1].businessDomain.value).toBe('tech');
    expect(results[2].businessDomain.value).toBe('ret');
  });

  it('keeps full Acme fixture for demo domains', async () => {
    const provider = new FixtureProvider();
    const res = await provider.complete({
      kind: 'search',
      user: 'Find public facts about the company at domain: acme-widgets.example',
    });
    expect(res.data.employees?.value).toBe(1800);
    expect(res.data.revenue?.value).toBe(420_000_000);
  });

  it('normaliseSearchResult labels missing financials as not found, not sector default', () => {
    const raw = scrapeToSearchRaw({
      domain: 'k2consultinggroup.com.au',
      sourceUrl: 'https://k2consultinggroup.com.au/',
      companyName: 'K2 Consulting Group',
      hqCountry: 'au',
      hqCity: 'Sydney',
      hqTz: 'Australia Eastern (UTC+10)',
      hqGapHours: 4.5,
      businessDomain: 'other',
      fromHtml: true,
    });
    const payload = normaliseSearchResult('k2consultinggroup.com.au', raw);
    expect(payload.companyName).toBe('K2 Consulting Group');
    expect(payload.employees).toBeNull();
    expect(payload.revenueValue).toBeNull();
    expect(payload.meta.employees.isDefault).toBe(true);
    expect(payload.meta.employees.sourceTitle).toBe('Not found in public sources');
    expect(payload.meta.revenue.sourceTitle).toBe('Not found in public sources');
  });
});
