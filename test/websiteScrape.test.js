import { describe, expect, it } from 'vitest';
import {
  scrapeCompanySite,
  scrapeToSearchRaw,
} from '../src/services/websiteScrape.js';
import { companyNameFromDomain } from '../src/utils/domain.js';

describe('websiteScrape', () => {
  it('companyNameFromDomain keeps K2 brand and splits consulting labels', () => {
    expect(companyNameFromDomain('k2consultinggroup.com.au')).toBe('K2 Consulting Group');
  });

  it('scrapes K2 Consulting Group homepage identity', async () => {
    const scraped = await scrapeCompanySite('k2consultinggroup.com.au');
    expect(scraped.fromHtml).toBe(true);
    expect(scraped.companyName).toMatch(/K2 Consulting Group/i);
    expect(scraped.hqCountry).toBe('au');
    expect(scraped.hqCity).toBe('Sydney');
    const raw = scrapeToSearchRaw(scraped);
    expect(raw.companyName.value).toMatch(/K2 Consulting Group/i);
  }, 30_000);

  it('infers distinct industries for microsoft vs shopify vs k2 domains', async () => {
    const k2 = await scrapeCompanySite('k2consultinggroup.com.au');
    const ms = await scrapeCompanySite('microsoft.com');
    const shop = await scrapeCompanySite('shopify.com');
    expect(k2.companyName).toMatch(/K2 Consulting Group/i);
    expect(ms.companyName).toMatch(/^Microsoft$/i);
    expect(shop.companyName).toMatch(/Shopify/i);
    expect(k2.businessDomain).toBe('other');
    expect(ms.businessDomain).toBe('tech');
    expect(shop.businessDomain).toBe('ret');
    expect(scrapeToSearchRaw(k2).revenue).toBeNull();
    expect(scrapeToSearchRaw(ms).revenue).toBeNull();
    expect(scrapeToSearchRaw(shop).revenue).toBeNull();
  }, 60_000);

  it('autopopulates name, industry and HQ city for major public sites', async () => {
    const nvidia = await scrapeCompanySite('nvidia.com');
    const apple = await scrapeCompanySite('apple.com');
    const wool = await scrapeCompanySite('woolworthsgroup.com.au');
    expect(nvidia.companyName).toMatch(/NVIDIA/i);
    expect(nvidia.businessDomain).toBe('tech');
    expect(nvidia.hqCity).toMatch(/Santa Clara/i);
    expect(apple.companyName).toMatch(/Apple/i);
    expect(apple.businessDomain).toBe('tech');
    expect(apple.hqCity).toMatch(/Cupertino/i);
    expect(wool.companyName).not.toMatch(/^Home$/i);
    expect(wool.companyName).toMatch(/Woolworths/i);
    expect(wool.businessDomain).toBe('ret');
    expect(wool.hqCountry).toBe('au');
  }, 60_000);
});
