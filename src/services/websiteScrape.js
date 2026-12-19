import { companyNameFromDomain } from '../utils/domain.js';
import { logger } from '../utils/logger.js';

const TLD_COUNTRY = {
  'com.au': 'au',
  'net.au': 'au',
  'org.au': 'au',
  'co.uk': 'uk',
  'org.uk': 'uk',
  'ac.uk': 'uk',
  'co.nz': 'nz',
  'co.in': 'in',
  'com.sg': 'sg',
  de: 'de',
  fr: 'fr',
  ca: 'ca',
  ie: 'ie',
};

const COUNTRY_TZ = {
  au: { tz: 'Australia Eastern (UTC+10)', gap: 4.5, cityHint: 'Sydney' },
  uk: { tz: 'UK (UTC+0)', gap: 5.5, cityHint: 'London' },
  us: { tz: 'US Eastern (UTC−5)', gap: 10.5, cityHint: null },
  us_west: { tz: 'US Pacific (UTC−8)', gap: 13.5, cityHint: null },
  in: { tz: 'India (UTC+5:30)', gap: 0, cityHint: null },
  nz: { tz: 'New Zealand (UTC+12)', gap: 6.5, cityHint: null },
  sg: { tz: 'Singapore (UTC+8)', gap: 2.5, cityHint: 'Singapore' },
  de: { tz: 'Central Europe (UTC+1)', gap: 4.5, cityHint: 'Berlin' },
  ca: { tz: 'US Eastern (UTC−5)', gap: 10.5, cityHint: 'Ottawa' },
};

const CITY_HINTS = [
  { re: /\bsanta clara\b/, country: 'us', city: 'Santa Clara', west: true },
  { re: /\bcupertino\b/, country: 'us', city: 'Cupertino', west: true },
  { re: /\bpalo alto\b/, country: 'us', city: 'Palo Alto', west: true },
  { re: /\bmountain view\b/, country: 'us', city: 'Mountain View', west: true },
  { re: /\bsan francisco\b|\bsilicon valley\b/, country: 'us', city: 'San Francisco', west: true },
  { re: /\bredmond\b/, country: 'us', city: 'Redmond', west: true },
  { re: /\bseattle\b/, country: 'us', city: 'Seattle', west: true },
  { re: /\baustin\b/, country: 'us', city: 'Austin', west: false },
  { re: /\bnew york\b|\bnyc\b/, country: 'us', city: 'New York', west: false },
  { re: /\bchicago\b/, country: 'us', city: 'Chicago', west: false },
  { re: /\bsydney\b/, country: 'au', city: 'Sydney', west: false },
  { re: /\bmelbourne\b/, country: 'au', city: 'Melbourne', west: false },
  { re: /\bbrisbane\b/, country: 'au', city: 'Brisbane', west: false },
  { re: /\blondon\b/, country: 'uk', city: 'London', west: false },
  { re: /\bottawa\b/, country: 'ca', city: 'Ottawa', west: false },
  { re: /\btoronto\b/, country: 'ca', city: 'Toronto', west: false },
  { re: /\bbengaluru\b|\bbangalore\b/, country: 'in', city: 'Bengaluru', west: false },
];

const GENERIC_TITLE_WORDS = new Set([
  'home',
  'welcome',
  'official',
  'official site',
  'official website',
  'index',
  'main',
  'start',
  'untitled',
]);

/**
 * Lightweight public homepage fetch for company identity when AI is unavailable.
 * @param {string} domain
 */
export async function scrapeCompanySite(domain) {
  const url = `https://${domain}/`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'user-agent': 'GCCYugaResearch/1.0 (+https://meark.org)',
        accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) {
      logger.warn({ domain, status: res.status }, 'website scrape HTTP error');
      return heuristicsOnly(domain);
    }
    const html = await res.text();
    return enrichFromHtml(domain, url, html);
  } catch (err) {
    logger.warn({ err, domain }, 'website scrape failed');
    return heuristicsOnly(domain);
  } finally {
    clearTimeout(timer);
  }
}

function heuristicsOnly(domain) {
  const hqCountry = countryFromDomain(domain);
  const tz = COUNTRY_TZ[hqCountry] || COUNTRY_TZ.us;
  return {
    domain,
    sourceUrl: `https://${domain}/`,
    companyName: companyNameFromDomain(domain),
    description: null,
    hqCountry,
    hqCity: tz.cityHint,
    hqTz: tz.tz,
    hqGapHours: tz.gap,
    businessDomain: inferBusinessDomain(domain, domain),
    employees: null,
    fromHtml: false,
  };
}

function enrichFromHtml(domain, url, html) {
  const head = html.slice(0, 160_000);
  const jsonLd = extractJsonLdOrganization(head);
  const siteName = metaContent(head, 'og:site_name') || metaContent(head, 'application-name');
  const ogTitle = metaContent(head, 'og:title') || titleTag(head);
  const description =
    metaContent(head, 'og:description') || metaNameContent(head, 'description');
  const companyName =
    pickCompanyName(jsonLd?.name || siteName, ogTitle, domain) || companyNameFromDomain(domain);

  let hqCountry = countryFromDomain(domain);
  let hqCity = COUNTRY_TZ[hqCountry]?.cityHint || null;
  let westCoast = false;

  const addressBlob = [
    jsonLd?.address?.addressLocality,
    jsonLd?.address?.addressRegion,
    jsonLd?.address?.addressCountry,
    typeof jsonLd?.address === 'string' ? jsonLd.address : '',
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const blob = `${domain} ${ogTitle || ''} ${description || ''} ${siteName || ''} ${addressBlob} ${companyName}`.toLowerCase();

  for (const hint of CITY_HINTS) {
    if (hint.re.test(blob) || hint.re.test(addressBlob)) {
      hqCountry = hint.country;
      hqCity = hint.city;
      westCoast = hint.west;
      break;
    }
  }

  if (!hqCity && /\bcanada\b|\bcanadian\b/.test(blob)) {
    hqCountry = 'ca';
    hqCity = COUNTRY_TZ.ca.cityHint;
  }

  // California / Pacific default for major US tech when city still unknown
  if (hqCountry === 'us' && !hqCity && /(nvidia|apple|google|meta|intel|amd|netflix|salesforce|adobe)/.test(domain)) {
    westCoast = true;
    if (/nvidia/.test(domain)) hqCity = 'Santa Clara';
    else if (/apple/.test(domain)) hqCity = 'Cupertino';
    else if (/microsoft/.test(domain)) hqCity = 'Redmond';
    else hqCity = 'San Francisco';
  }

  const tzBase = westCoast ? COUNTRY_TZ.us_west : COUNTRY_TZ[hqCountry] || COUNTRY_TZ.us;
  const businessDomain = inferBusinessDomain(blob, domain);
  const employees = parseEmployees(jsonLd?.numberOfEmployees, head);

  return {
    domain,
    sourceUrl: url,
    companyName,
    description,
    hqCountry,
    hqCity: hqCity || tzBase.cityHint,
    hqTz: tzBase.tz,
    hqGapHours: tzBase.gap,
    businessDomain,
    employees,
    fromHtml: true,
  };
}

/**
 * Convert scrape result into the AiField-shaped object expected by normaliseSearchResult.
 */
export function scrapeToSearchRaw(scraped) {
  if (!scraped) return null;
  const src = scraped.sourceUrl;
  const title = scraped.fromHtml ? scraped.domain : null;
  const field = (value, confidence = 'Medium') =>
    value == null || value === ''
      ? null
      : {
          value,
          sourceUrl: src,
          sourceTitle: title || scraped.domain,
          confidence,
        };

  const employees =
    scraped.employees != null && Number.isFinite(Number(scraped.employees))
      ? field(Number(scraped.employees), 'Medium')
      : null;

  return {
    companyName: field(scraped.companyName, scraped.fromHtml ? 'High' : 'Low'),
    businessDomain: field(scraped.businessDomain, scraped.fromHtml ? 'Medium' : 'Low'),
    hqCity: field(scraped.hqCity, scraped.fromHtml ? 'Medium' : 'Low'),
    hqCountry: field(scraped.hqCountry, 'Medium'),
    hqTz: field(scraped.hqTz, 'Medium'),
    hqGapHours: field(scraped.hqGapHours, 'Medium'),
    revenue: null,
    revenueCurrency: field(scraped.hqCountry === 'au' ? 'AUD' : 'USD', 'Low'),
    opex: null,
    staffCosts: null,
    employees,
    countries: scraped.hqCountry
      ? [
          {
            countryCode: scraped.hqCountry,
            tzName: scraped.hqTz,
            gapHours: scraped.hqGapHours,
            people: employees ? Number(employees.value) : null,
          },
        ]
      : [],
    offshore: { kind: 'none', confidence: 'Low' },
  };
}

export function scrapeHintForPrompt(scraped) {
  if (!scraped?.fromHtml) return '';
  return [
    'Homepage public metadata (use to ground your answer; prefer these over guesses):',
    scraped.companyName ? `- Company name: ${scraped.companyName}` : null,
    scraped.description ? `- Description: ${scraped.description}` : null,
    scraped.hqCity ? `- Likely city: ${scraped.hqCity}` : null,
    scraped.hqCountry ? `- Likely country: ${scraped.hqCountry}` : null,
    scraped.employees != null ? `- Employees (public): ${scraped.employees}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

function countryFromDomain(domain) {
  const labels = String(domain).toLowerCase().split('.');
  if (labels.length >= 2) {
    const lastTwo = labels.slice(-2).join('.');
    if (TLD_COUNTRY[lastTwo]) return TLD_COUNTRY[lastTwo];
    const last = labels[labels.length - 1];
    if (TLD_COUNTRY[last]) return TLD_COUNTRY[last];
  }
  return 'us';
}

function looksLikeTagline(s) {
  const t = String(s || '');
  if ((t.match(/,/g) || []).length >= 2 || /&/.test(t) || t.length > 48) return true;
  // Marketing slogans: many words, or slogan-y vocabulary
  const words = t.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 4) return true;
  if (/\b(leader|leading|world|discover|explore|welcome to|official site)\b/i.test(t)) return true;
  return false;
}

function isGenericLabel(s) {
  const key = String(s || '')
    .trim()
    .toLowerCase();
  return !key || GENERIC_TITLE_WORDS.has(key) || key.length < 2;
}

function pickCompanyName(siteName, ogTitle, domain) {
  const brand = companyNameFromDomain(domain);
  const brandKey = brand.toLowerCase().replace(/\s+/g, '');

  const candidates = [];
  if (siteName) candidates.push(cleanName(siteName));
  if (ogTitle) {
    for (const part of ogTitle.split(/\s*[|\-–—:]\s*/)) {
      const cleaned = cleanName(part);
      if (cleaned) candidates.push(cleaned);
    }
  }

  // Prefer an exact/near brand match from meta (e.g. "NVIDIA" in title parts).
  const brandHit = candidates.find((p) => {
    const key = p.toLowerCase().replace(/\s+/g, '');
    return (
      key === brandKey ||
      (brandKey.length >= 3 && (key.startsWith(brandKey) || brandKey.startsWith(key))) ||
      (brandKey.length >= 4 && key.includes(brandKey))
    );
  });
  if (brandHit && brandHit.length < 80 && !isGenericLabel(brandHit) && !looksLikeTagline(brandHit)) {
    return brandHit;
  }

  if (siteName && siteName.trim().length >= 2 && !looksLikeTagline(siteName) && !isGenericLabel(siteName)) {
    return cleanName(siteName);
  }

  if (ogTitle) {
    const parts = ogTitle
      .split(/\s*[|\-–—:]\s*/)
      .map((p) => cleanName(p))
      .filter(Boolean);
    const first = parts[0];
    const last = parts[parts.length - 1];
    // "Home | Woolworths Group" → prefer last when first is generic
    if (isGenericLabel(first) && last && !isGenericLabel(last) && !looksLikeTagline(last) && last.length < 80) {
      return last;
    }
    if (last && !looksLikeTagline(last) && !isGenericLabel(last) && /[a-z]/i.test(last) && last.length >= 3 && last.length < 80) {
      return last;
    }
    if (first && !looksLikeTagline(first) && !isGenericLabel(first) && first.length < 80) {
      return first;
    }
  }
  return brand;
}

function cleanName(name) {
  return String(name)
    .replace(/\s+/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .trim();
}

function inferBusinessDomain(blob, domain = '') {
  const host = String(domain || '').toLowerCase();
  if (
    /(microsoft|oracle|salesforce|adobe|github|atlassian|cloudflare|nvidia|apple|google|meta|intel|amd|ibm|cisco)/.test(
      host,
    )
  ) {
    return 'tech';
  }
  if (/(shopify|amazon|ebay|walmart|target|etsy|woolworths|tesco|costco)/.test(host)) return 'ret';
  if (/(jpmorgan|hsbc|goldmansachs|citi|barclays)/.test(host)) return 'bfs';

  if (
    /\b(software|saas|cloud|cyber|gpu|semiconductor|operating system|developer|platform|artificial intelligence|\bai\b|technology|tech)\b/.test(
      blob,
    )
  ) {
    return 'tech';
  }
  if (/\b(bank|financ|fintech|wealth)\b/.test(blob)) return 'bfs';
  if (/\b(insur)\b/.test(blob)) return 'ins';
  // Avoid bare "shop" — Apple/Microsoft marketing copy triggers false retail.
  if (/\b(retail|e-?commerce|online store|supermarket|grocery|merchant)\b/.test(blob)) return 'ret';
  if (/\b(manufactur|industrial|factory)\b/.test(blob)) return 'mfg';
  if (/\b(health|pharma|hospital|clinic)\b/.test(blob)) return 'hls';
  return 'other';
}

function extractJsonLdOrganization(html) {
  const scripts = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const block of scripts) {
    const raw = block.replace(/^[\s\S]*?>/, '').replace(/<\/script>$/i, '');
    try {
      const data = JSON.parse(raw);
      const nodes = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
      for (const node of nodes) {
        const type = node['@type'];
        const types = Array.isArray(type) ? type : [type];
        if (types.some((t) => /organization|corporation|company|store/i.test(String(t || '')))) {
          return node;
        }
      }
    } catch {
      /* ignore bad JSON-LD */
    }
  }
  return null;
}

function parseEmployees(value, html) {
  if (value != null) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.round(value);
    if (typeof value === 'object' && value.value != null) {
      const n = Number(String(value.value).replace(/,/g, ''));
      if (Number.isFinite(n) && n > 0) return Math.round(n);
    }
    const n = Number(String(value).replace(/,/g, ''));
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  const m = html.match(
    /"numberOfEmployees"\s*:\s*(?:\{\s*"value"\s*:\s*)?["']?([\d,]+)/i,
  );
  if (m?.[1]) {
    const n = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(n) && n > 0 && n < 5_000_000) return Math.round(n);
  }
  return null;
}

function metaContent(html, property) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escapeReg(property)}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escapeReg(property)}["']`,
    'i',
  );
  return decode(re.exec(html)?.[1] || re2.exec(html)?.[1] || null);
}

function metaNameContent(html, name) {
  return metaContent(html, name);
}

function titleTag(html) {
  const m = /<title[^>]*>([^<]+)<\/title>/i.exec(html);
  return decode(m?.[1] || null);
}

function decode(s) {
  if (!s) return null;
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function escapeReg(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
