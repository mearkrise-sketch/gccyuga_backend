import { callAi, TIMEOUTS } from '../ai/client.js';
import { SearchResultSchema } from '../ai/schemas.js';
import * as jobsRepository from '../repositories/jobsRepository.js';
import * as assessmentsRepository from '../repositories/assessmentsRepository.js';
import {
  scrapeCompanySite,
  scrapeHintForPrompt,
  scrapeToSearchRaw,
} from '../services/websiteScrape.js';
import { wrapSearchCache } from '../services/searchCacheMeta.js';
import { companyNameFromDomain } from '../utils/domain.js';
import { logger } from '../utils/logger.js';

export const SEARCH_STEPS = [
  { key: 'company', label: 'Finding the company name and industry' },
  { key: 'hq', label: 'Locating headquarters and time zone' },
  { key: 'size', label: 'Estimating employees and scale' },
  { key: 'financials', label: 'Looking for revenue and cost figures' },
  { key: 'offshore', label: 'Checking for India or vendor teams' },
  { key: 'countries', label: 'Mapping where people work today' },
];

const SECTOR_DEFAULTS = {
  businessDomain: 'other',
  hqCountry: 'us',
  hqCity: null,
  hqTz: 'US Eastern (UTC−5)',
  hqGapHours: 10.5,
  coverage: 'biz',
  revenueCurrency: 'USD',
  offshore: { kind: 'none' },
};

/**
 * Run the AI company search: six checklist steps, defaults for missing fields,
 * finish with whatever was found if the 90 s budget expires.
 */
export async function runSearchJob({ jobId, assessmentId, domain }) {
  const deadline = Date.now() + TIMEOUTS.search;
  let raw = null;
  /** @type {'ai' | 'scrape' | 'mixed'} */
  let source = 'scrape';
  /** @type {string} */
  let provider = 'scrape';

  // Public homepage metadata — grounds AI and covers Anthropic/OpenAI outages.
  const scraped = await scrapeCompanySite(domain).catch((err) => {
    logger.warn({ err, domain }, 'website scrape threw');
    return null;
  });

  try {
    const remaining = Math.max(1_000, deadline - Date.now());
    const hint = scrapeHintForPrompt(scraped);
    const aiPromise = callAi({
      kind: 'search',
      assessmentId,
      timeoutMs: remaining,
      schema: SearchResultSchema,
      system: SEARCH_SYSTEM,
      user: [
        `Find public facts about the company at domain: ${domain}`,
        hint,
      ]
        .filter(Boolean)
        .join('\n\n'),
    });
    const timed = await Promise.race([
      aiPromise,
      sleep(remaining).then(() => ({ __timeout: true })),
    ]);
    if (timed?.__timeout) {
      logger.warn({ assessmentId, domain }, 'SearchJob timed out; applying scrape/defaults');
      void aiPromise.catch(() => {});
      raw = scrapeToSearchRaw(scraped);
      source = 'scrape';
      provider = 'scrape';
    } else {
      raw = mergeAiWithScrape(timed.data, scraped);
      provider = timed.provider || 'ai';
      source = scraped ? 'mixed' : 'ai';
    }
  } catch (err) {
    logger.warn(
      { err, assessmentId, domain },
      'SearchJob AI failed; using website scrape / sector defaults',
    );
    raw = scrapeToSearchRaw(scraped);
    source = 'scrape';
    provider = 'scrape';
  }

  const payload = normaliseSearchResult(domain, raw);
  await emitSteps(jobId, payload);
  await applySearchResult(assessmentId, payload);
  // Never cache fixture provider output — it would replay shared demo figures.
  if (provider !== 'fixture') {
    await jobsRepository.putSearchCache(
      domain,
      wrapSearchCache(payload, { provider, source }),
    );
  } else {
    logger.info({ domain }, 'Skipping search cache write for fixture provider');
  }
  await jobsRepository.finishJob(jobId, 'done', null);
  return payload;
}

/** Prefer AI values; fill nulls from homepage scrape. */
function mergeAiWithScrape(aiRaw, scraped) {
  if (!scraped) return aiRaw;
  const scrapeRaw = scrapeToSearchRaw(scraped);
  if (!aiRaw) return scrapeRaw;
  const out = { ...aiRaw };
  for (const key of [
    'companyName',
    'businessDomain',
    'hqCity',
    'hqCountry',
    'hqTz',
    'hqGapHours',
    'revenueCurrency',
  ]) {
    const aiField = aiRaw[key];
    const hasAi =
      aiField != null &&
      aiField.value !== null &&
      aiField.value !== undefined &&
      String(aiField.value).trim() !== '';
    if (!hasAi && scrapeRaw?.[key]) out[key] = scrapeRaw[key];
  }
  if ((!aiRaw.countries || aiRaw.countries.length === 0) && scrapeRaw?.countries?.length) {
    out.countries = scrapeRaw.countries;
  }
  return out;
}

export async function runCachedSearchJob({ jobId, assessmentId, payload }) {
  await emitSteps(jobId, payload);
  await applySearchResult(assessmentId, payload);
  await jobsRepository.finishJob(jobId, 'done', null);
  return payload;
}

async function emitSteps(jobId, payload) {
  const total = SEARCH_STEPS.length;
  for (let i = 0; i < total; i += 1) {
    const step = SEARCH_STEPS[i];
    const pct = Math.round(((i + 1) / total) * 100);
    await jobsRepository.addEvent(
      jobId,
      step.key,
      step.label,
      foundValueForStep(step.key, payload),
      pct,
    );
  }
}

/**
 * Apply a normalised search payload onto assessment + profile tables.
 */
export async function applySearchResult(assessmentId, result) {
  await assessmentsRepository.updateCompany(assessmentId, {
    companyName: result.companyName,
    businessDomain: result.businessDomain,
    hqCity: result.hqCity,
    hqCountry: result.hqCountry,
    hqTz: result.hqTz,
    hqGapHours: result.hqGapHours,
    coverage: result.coverage,
    revenueValue: result.revenueValue,
    revenueCurrency: result.revenueCurrency,
    revenueYear: result.revenueYear,
    opexValue: result.opexValue,
    staffCostsValue: result.staffCostsValue,
    employees: result.employees,
  });

  const fieldSpecs = [
    {
      fieldKey: 'companyName',
      valueText: result.companyName,
      confidence: result.meta.companyName.confidence,
      isDefault: result.meta.companyName.isDefault,
      sourceTitle: result.meta.companyName.sourceTitle,
      sourceUrl: result.meta.companyName.sourceUrl,
    },
    {
      fieldKey: 'businessDomain',
      valueText: result.businessDomain,
      confidence: result.meta.businessDomain.confidence,
      isDefault: result.meta.businessDomain.isDefault,
      sourceTitle: result.meta.businessDomain.sourceTitle,
      sourceUrl: result.meta.businessDomain.sourceUrl,
    },
    {
      fieldKey: 'hqCountry',
      valueText: result.hqCountry,
      confidence: result.meta.hqCountry.confidence,
      isDefault: result.meta.hqCountry.isDefault,
      sourceTitle: result.meta.hqCountry.sourceTitle,
      sourceUrl: result.meta.hqCountry.sourceUrl,
    },
    {
      fieldKey: 'hqCity',
      valueText: result.hqCity,
      confidence: result.meta.hqCity?.confidence || result.meta.hqCountry.confidence,
      isDefault: result.meta.hqCity?.isDefault ?? result.meta.hqCountry.isDefault,
      sourceTitle: result.meta.hqCity?.sourceTitle || result.meta.hqCountry.sourceTitle,
      sourceUrl: result.meta.hqCity?.sourceUrl || result.meta.hqCountry.sourceUrl,
    },
    {
      fieldKey: 'hqTz',
      valueText: result.hqTz,
      confidence: result.meta.hqTz.confidence,
      isDefault: result.meta.hqTz.isDefault,
      sourceTitle: result.meta.hqTz.sourceTitle,
      sourceUrl: result.meta.hqTz.sourceUrl,
    },
    {
      fieldKey: 'hqGapHours',
      valueNum: result.hqGapHours,
      unit: 'hours',
      confidence: result.meta.hqGapHours.confidence,
      isDefault: result.meta.hqGapHours.isDefault,
      sourceTitle: result.meta.hqGapHours.sourceTitle,
      sourceUrl: result.meta.hqGapHours.sourceUrl,
    },
    {
      fieldKey: 'employees',
      valueNum: result.employees,
      unit: 'people',
      confidence: result.meta.employees.confidence,
      isDefault: result.meta.employees.isDefault,
      sourceTitle: result.meta.employees.sourceTitle,
      sourceUrl: result.meta.employees.sourceUrl,
    },
    {
      fieldKey: 'revenue',
      valueNum: result.revenueValue,
      unit: result.revenueCurrency || 'USD',
      year: result.revenueYear,
      confidence: result.meta.revenue.confidence,
      isDefault: result.meta.revenue.isDefault,
      sourceTitle: result.meta.revenue.sourceTitle,
      sourceUrl: result.meta.revenue.sourceUrl,
    },
    {
      fieldKey: 'opex',
      valueNum: result.opexValue,
      unit: result.revenueCurrency || 'USD',
      confidence: result.meta.opex.confidence,
      isDefault: result.meta.opex.isDefault,
      sourceTitle: result.meta.opex.sourceTitle,
      sourceUrl: result.meta.opex.sourceUrl,
    },
    {
      fieldKey: 'staffCosts',
      valueNum: result.staffCostsValue,
      unit: result.revenueCurrency || 'USD',
      confidence: result.meta.staffCosts.confidence,
      isDefault: result.meta.staffCosts.isDefault,
      sourceTitle: result.meta.staffCosts.sourceTitle,
      sourceUrl: result.meta.staffCosts.sourceUrl,
    },
  ];

  for (const f of fieldSpecs) {
    await assessmentsRepository.upsertField(assessmentId, { ...f, editedByUser: false });
  }

  if (result.countries?.length) {
    const onlyOne = result.countries.length === 1;
    for (const c of result.countries) {
      let people = c.people ?? null;
      // Autopopulate HQ country headcount from company employees when research left it blank.
      if (people == null && onlyOne && result.employees != null) {
        people = result.employees;
      } else if (
        people == null &&
        result.employees != null &&
        String(c.countryCode).toLowerCase() === String(result.hqCountry).toLowerCase()
      ) {
        people = result.employees;
      }
      await assessmentsRepository.upsertCountry(assessmentId, {
        countryCode: c.countryCode,
        tzName: c.tzName || null,
        gapHours: c.gapHours ?? null,
        people,
      });
    }
  } else {
    await assessmentsRepository.upsertCountry(assessmentId, {
      countryCode: result.hqCountry,
      tzName: result.hqTz,
      gapHours: result.hqGapHours,
      people: result.employees,
    });
  }

  await assessmentsRepository.upsertOffshore(assessmentId, {
    kind: result.offshore?.kind || 'none',
    vendorPeople: result.offshore?.vendorPeople ?? null,
    vendorWork: result.offshore?.vendorWork ?? null,
    sourceUrl: result.offshore?.sourceUrl ?? null,
    confidence: result.offshore?.confidence || 'Low',
  });

  await assessmentsRepository.setStatus(assessmentId, 'profile');
}

/**
 * Flatten AiFieldSchema result + fill sector defaults with isDefault flags.
 */
export function normaliseSearchResult(domain, raw) {
  const companyDefault = companyNameFromDomain(domain);
  const meta = {};

  const pick = (key, fallback, { asNumber = false, sectorDefault = false } = {}) => {
    const field = raw?.[key];
    const has =
      field != null &&
      field.value !== null &&
      field.value !== undefined &&
      String(field.value).trim() !== '';
    const value = has ? field.value : fallback;
    meta[key] = {
      isDefault: !has,
      confidence: has ? field.confidence || 'Medium' : 'Low',
      // Only label true sector placeholders as such — missing financials are "not found".
      sourceTitle: has
        ? field.sourceTitle || null
        : sectorDefault
          ? 'Sector estimate'
          : 'Not found in public sources',
      sourceUrl: has ? field.sourceUrl || null : null,
    };
    if (asNumber) {
      if (value == null || value === '') return null;
      const n = Number(value);
      return Number.isFinite(n) ? n : null;
    }
    return value;
  };

  const companyName = String(pick('companyName', companyDefault) || companyDefault);
  const businessDomain = mapDomain(
    String(
      pick('businessDomain', SECTOR_DEFAULTS.businessDomain, { sectorDefault: true }) || 'other',
    ),
  );
  const hqCountry = String(
    pick('hqCountry', SECTOR_DEFAULTS.hqCountry, { sectorDefault: true }) || 'us',
  ).toLowerCase();
  const hqCity = pick('hqCity', SECTOR_DEFAULTS.hqCity);
  const hqTz = String(
    pick('hqTz', SECTOR_DEFAULTS.hqTz, { sectorDefault: true }) || SECTOR_DEFAULTS.hqTz,
  );
  const hqGapHours =
    pick('hqGapHours', SECTOR_DEFAULTS.hqGapHours, {
      asNumber: true,
      sectorDefault: true,
    }) ?? 10.5;
  const employees = pick('employees', null, { asNumber: true });
  const revenueValue = pick('revenue', null, { asNumber: true });
  const revenueCurrency = String(
    pick('revenueCurrency', SECTOR_DEFAULTS.revenueCurrency, { sectorDefault: true }) || 'USD',
  );
  const revenueYear =
    raw?.revenue?.year != null && Number.isFinite(Number(raw.revenue.year))
      ? Number(raw.revenue.year)
      : null;
  const opexValue = pick('opex', null, { asNumber: true });
  const staffCostsValue = pick('staffCosts', null, { asNumber: true });

  const countries =
    Array.isArray(raw?.countries) && raw.countries.length
      ? raw.countries.map((c) => ({
          countryCode: String(c.countryCode).toLowerCase(),
          tzName: c.tzName ?? null,
          gapHours: c.gapHours != null ? Number(c.gapHours) : null,
          people: c.people != null ? Number(c.people) : null,
        }))
      : [
          {
            countryCode: hqCountry,
            tzName: hqTz,
            gapHours: hqGapHours,
            people: employees,
          },
        ];

  const offshore = raw?.offshore?.kind
    ? {
        kind: raw.offshore.kind,
        vendorPeople: raw.offshore.vendorPeople ?? null,
        vendorWork: raw.offshore.vendorWork ?? null,
        sourceUrl: raw.offshore.sourceUrl ?? null,
        confidence: raw.offshore.confidence || 'Low',
      }
    : { ...SECTOR_DEFAULTS.offshore, confidence: 'Low' };

  return {
    domain,
    companyName,
    businessDomain,
    hqCity: hqCity ? String(hqCity) : null,
    hqCountry,
    hqTz,
    hqGapHours: Number(hqGapHours),
    coverage: SECTOR_DEFAULTS.coverage,
    employees,
    revenueValue,
    revenueCurrency,
    revenueYear,
    opexValue,
    staffCostsValue,
    countries,
    offshore,
    meta,
  };
}

export function foundValueForStep(key, payload) {
  switch (key) {
    case 'company':
      return payload.companyName || null;
    case 'hq':
      return payload.hqCountry || null;
    case 'size':
      return payload.employees != null ? String(payload.employees) : null;
    case 'financials':
      return payload.revenueValue != null ? String(payload.revenueValue) : null;
    case 'offshore':
      return payload.offshore?.kind || 'none';
    case 'countries':
      return (payload.countries || []).map((c) => c.countryCode).join(', ') || null;
    default:
      return null;
  }
}

const SEARCH_SYSTEM = `You research the real company that owns the given website domain.
Use public knowledge about that specific organisation (about page, LinkedIn, filings, news).
Never substitute a placeholder or unrelated example company.
Return JSON matching the schema: companyName, businessDomain, hqCity, hqCountry, hqTz, hqGapHours,
revenue (value+year), revenueCurrency, opex, staffCosts, employees, countries[], offshore.
Each scalar field is { value, sourceUrl, sourceTitle, confidence } or null when unknown.
companyName must be the organisation's real trading or legal name for that domain.
businessDomain is one of: bfs, ins, ret, mfg, tech, hls, other
(aliases banking→bfs, insurance→ins, retail→ret, manufacturing→mfg, technology→tech, healthcare→hls;
professional services / consulting / advisory → other unless clearly tech).
hqCountry is a short country code (us, uk, au, de, ...). For *.com.au prefer au when HQ is Australia.
hqTz should match the HQ (e.g. Australia/Sydney → AEST/AEDT label). offshore.kind is none|vendor_india|vendor_other|own_india.
Do not invent precise financials; leave null when not public.`;

const DOMAIN_ALIASES = {
  banking: 'bfs',
  bfs: 'bfs',
  insurance: 'ins',
  ins: 'ins',
  retail: 'ret',
  ret: 'ret',
  manufacturing: 'mfg',
  mfg: 'mfg',
  technology: 'tech',
  tech: 'tech',
  saas: 'tech',
  healthcare: 'hls',
  hls: 'hls',
  pharma: 'hls',
  other: 'other',
};

function mapDomain(raw) {
  const key = String(raw || 'other')
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_');
  return DOMAIN_ALIASES[key] || DOMAIN_ALIASES[key.split('_')[0]] || 'other';
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
