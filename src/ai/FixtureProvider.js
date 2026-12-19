import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AiProvider } from './AiProvider.js';
import { companyNameFromDomain } from '../utils/domain.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * Recorded AI responses for CI / E2E — no live network calls.
 * For real domains, only identity hints are adapted; Acme financials are stripped
 * so fixture mode cannot leak identical revenue/headcount into every assessment.
 * Full Acme fixture figures are kept only for acme* / *.example domains (golden tests).
 */
export class FixtureProvider extends AiProvider {
  constructor(fixtureDir = join(root, 'test/fixtures/ai')) {
    super();
    this.fixtureDir = fixtureDir;
  }

  async complete({ kind, user }) {
    const started = Date.now();
    const file =
      kind === 'search'
        ? 'search.json'
        : kind === 'summary'
          ? 'summary.json'
          : kind === 'report'
            ? 'report.json'
            : null;
    if (!file) {
      return {
        data: null,
        provider: 'fixture',
        model: 'fixture',
        ms: Date.now() - started,
        ok: false,
        error: `No fixture for kind ${kind}`,
      };
    }
    const raw = JSON.parse(readFileSync(join(this.fixtureDir, file), 'utf8'));
    let data = raw;
    if (kind === 'search') {
      data = adaptSearchFixture(raw, user);
    }
    if (kind === 'summary' && raw.template) {
      data = { summaryMd: applyTemplate(raw.template, user) };
    }
    if (kind === 'report' && raw.templateSections) {
      data = {
        sections: raw.templateSections.map((s) => ({
          num: s.num,
          title: s.title,
          markdown: applyTemplate(s.markdown, user),
        })),
      };
    }
    return {
      data,
      provider: 'fixture',
      model: 'fixture-v1',
      tokensIn: 10,
      tokensOut: 20,
      costEst: 0,
      ms: Date.now() - started,
      ok: true,
    };
  }
}

function isDemoDomain(domain) {
  const d = String(domain || '').toLowerCase();
  return d.startsWith('acme') || d.endsWith('.example') || d.includes('example.');
}

function countryFromDomain(domain) {
  const d = String(domain || '').toLowerCase();
  if (d.endsWith('.com.au') || d.endsWith('.net.au') || d.endsWith('.org.au')) return 'au';
  if (d.endsWith('.co.uk') || d.endsWith('.uk')) return 'uk';
  if (d.endsWith('.ca')) return 'ca';
  if (d.endsWith('.de')) return 'de';
  if (d.endsWith('.sg')) return 'sg';
  if (d.endsWith('.in')) return 'in';
  if (d.endsWith('.jp')) return 'jp';
  return 'us';
}

function domainHint(domain) {
  const label = String(domain || '')
    .split('.')[0]
    .toLowerCase();
  if (/(shop|store|commerce|retail)/.test(label)) return 'ret';
  if (/(soft|tech|cloud|data|micro|oracle|salesforce|adobe)/.test(label)) return 'tech';
  if (/(bank|fin|capital|invest)/.test(label)) return 'bfs';
  if (/(insur|life)/.test(label)) return 'ins';
  if (/(health|pharma|bio)/.test(label)) return 'hls';
  if (/(mfg|motor|auto|industrial)/.test(label)) return 'mfg';
  return 'other';
}

const COUNTRY_META = {
  au: { city: 'Sydney', tz: 'Australia Eastern (UTC+10)', gap: 4.5 },
  uk: { city: 'London', tz: 'UK (UTC+0)', gap: 5.5 },
  ca: { city: 'Toronto', tz: 'US Eastern (UTC−5)', gap: 10.5 },
  us: { city: null, tz: 'US Eastern (UTC−5)', gap: 10.5 },
  de: { city: 'Berlin', tz: 'Central Europe (UTC+1)', gap: 4.5 },
  sg: { city: 'Singapore', tz: 'Singapore (UTC+8)', gap: 2.5 },
  in: { city: 'Bengaluru', tz: 'India (UTC+5:30)', gap: 0 },
  jp: { city: 'Tokyo', tz: 'Japan (UTC+9)', gap: 3.5 },
};

function adaptSearchFixture(raw, user) {
  const data = structuredClone(raw);
  const match = String(user).match(/domain:\s*([a-z0-9.-]+)/i);
  const domain = match?.[1];
  if (!domain || !data.companyName) return data;

  const name = companyNameFromDomain(domain);
  data.companyName = {
    ...data.companyName,
    value: name,
    sourceUrl: `https://${domain}`,
    sourceTitle: domain,
    confidence: 'Low',
  };

  // Keep full Acme figures only for demo/example domains used in golden/E2E fixtures.
  if (isDemoDomain(domain)) return data;

  const hq = countryFromDomain(domain);
  const meta = COUNTRY_META[hq] || COUNTRY_META.us;
  data.businessDomain = {
    value: domainHint(domain),
    sourceUrl: `https://${domain}`,
    sourceTitle: domain,
    confidence: 'Low',
  };
  data.hqCountry = {
    value: hq,
    sourceUrl: `https://${domain}`,
    sourceTitle: domain,
    confidence: 'Medium',
  };
  data.hqCity = meta.city
    ? {
        value: meta.city,
        sourceUrl: `https://${domain}`,
        sourceTitle: domain,
        confidence: 'Low',
      }
    : null;
  data.hqTz = {
    value: meta.tz,
    sourceUrl: `https://${domain}`,
    sourceTitle: domain,
    confidence: 'Low',
  };
  data.hqGapHours = {
    value: meta.gap,
    unit: 'hours',
    confidence: 'Low',
  };
  // Never invent shared Acme financials for real companies in fixture mode.
  data.revenue = null;
  data.opex = null;
  data.staffCosts = null;
  data.employees = null;
  data.countries = [
    {
      countryCode: hq,
      tzName: meta.tz,
      gapHours: meta.gap,
      people: null,
    },
  ];
  data.offshore = { kind: 'none', confidence: 'Low' };
  data.revenueCurrency = {
    value: hq === 'au' || hq === 'uk' || hq === 'ca' ? (hq === 'au' ? 'AUD' : hq === 'uk' ? 'GBP' : 'CAD') : 'USD',
    confidence: 'Low',
  };
  return data;
}

function applyTemplate(template, user) {
  let numbers = {};
  const match = String(user).match(/FIXED_NUMBERS:\s*(\{[\s\S]*?\})\s*(?:\n|$)/);
  if (match) {
    try {
      numbers = JSON.parse(match[1]);
    } catch {
      numbers = {};
    }
  }
  const company = /Company:\s*(.+)/.exec(String(user));
  if (company) numbers.companyName = company[1].trim();
  return String(template).replace(/\{\{(\w+)\}\}/g, (_, key) =>
    numbers[key] != null ? String(numbers[key]) : `{{${key}}}`,
  );
}
