/**
 * Search-cache provenance helpers.
 * Fixture / demo payloads must never be replayed as real company research.
 */

export const CACHE_META_KEY = '_cacheMeta';

/** Acme fixture fingerprints that poisoned interactive runs. */
export function looksLikeAcmeFixture(payload) {
  if (!payload || typeof payload !== 'object') return false;
  const employees = payload.employees;
  const revenue = payload.revenueValue ?? payload.revenue?.value;
  const city = String(payload.hqCity || payload.hqCity?.value || '').toLowerCase();
  const name = String(payload.companyName || payload.companyName?.value || '').toLowerCase();
  if (name.includes('acme widgets')) return true;
  if (Number(employees) === 1800 && Number(revenue) === 420_000_000) return true;
  if (city === 'chicago' && Number(employees) === 1800) return true;
  return false;
}

/**
 * @param {unknown} stored
 * @returns {{ ok: true, payload: object, meta: object | null } | { ok: false, reason: string }}
 */
export function unwrapSearchCache(stored) {
  if (!stored || typeof stored !== 'object') {
    return { ok: false, reason: 'empty' };
  }
  const meta = stored[CACHE_META_KEY] || null;
  if (meta?.provider === 'fixture') {
    return { ok: false, reason: 'fixture_provider' };
  }
  if (looksLikeAcmeFixture(stored)) {
    return { ok: false, reason: 'acme_fingerprint' };
  }
  const payload = { ...stored };
  delete payload[CACHE_META_KEY];
  return { ok: true, payload, meta };
}

/**
 * @param {object} payload normalised search result
 * @param {{ provider: string, source: string }} meta
 */
export function wrapSearchCache(payload, meta) {
  return {
    ...payload,
    [CACHE_META_KEY]: {
      provider: meta.provider,
      source: meta.source,
      cachedAt: new Date().toISOString(),
    },
  };
}

/** Fixtures are allowed only in unit tests or explicit E2E runs. */
export function fixturesAllowed() {
  if (process.env.NODE_ENV === 'test') return true;
  return process.env.AI_FIXTURES === '1' && process.env.E2E_TEST === '1';
}
