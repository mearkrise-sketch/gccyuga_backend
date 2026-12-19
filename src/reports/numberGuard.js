/**
 * Ensure every significant number in AI text matches engine-provided fixed values.
 * Returns { ok, mismatches } where mismatches list numbers found that aren't allowed.
 */

/**
 * Build the allow-list of numeric tokens from engine totals/rows.
 * @param {{ totals: object, rows?: object[] }} numbers
 */
export function buildAllowedNumbers({ totals, rows = [] }) {
  const allowed = new Set();

  const add = (n, digits = null) => {
    if (n == null || Number.isNaN(Number(n))) return;
    const num = Number(n);
    allowed.add(String(num));
    allowed.add(String(Math.round(num)));
    if (digits != null) allowed.add(num.toFixed(digits));
    // US$m style
    if (Math.abs(num) >= 100) {
      allowed.add((num / 1000).toFixed(1));
      allowed.add((num / 1000).toFixed(2));
    }
  };

  add(totals.toIndia);
  add(totals.people);
  add(totals.savingK);
  add(totals.savingPct);
  add(Math.round(Number(totals.savingPct)));
  add(totals.sites);
  add(totals.costTodayK);
  if (totals.savingPctOfRevenue != null) add(totals.savingPctOfRevenue, 1);
  if (totals.savingK != null) {
    const m = Number(totals.savingK) / 1000;
    add(m, 1);
    add(m, 2);
  }
  if (totals.costTodayK != null) {
    const m = Number(totals.costTodayK) / 1000;
    add(m, 1);
    add(m, 2);
  }

  for (const r of rows) {
    add(r.toIndia ?? r.to_india);
    add(r.people);
    add(r.savingK ?? r.saving_k);
    add(r.savingPct ?? r.saving_pct);
    add(Math.round(Number(r.savingPct ?? r.saving_pct)));
    add(r.costTodayK ?? r.cost_today_k);
  }

  // Common non-engine numbers that appear in templates (years, months, bands)
  for (const n of [0, 1, 2, 3, 4, 5, 6, 12, 18, 24, 25, 36, 75, 100, 300]) {
    allowed.add(String(n));
  }

  return allowed;
}

/**
 * Extract numbers from text (integers and decimals, including commas).
 * @param {string} text
 */
export function extractNumbers(text) {
  const matches = String(text).match(/\d[\d,]*(?:\.\d+)?/g) || [];
  return matches.map((m) => m.replace(/,/g, ''));
}

/**
 * @param {string} text
 * @param {Set<string>} allowed
 */
export function checkNumbers(text, allowed) {
  const found = extractNumbers(text);
  const mismatches = [];
  for (const n of found) {
    if (!allowed.has(n)) {
      // allow trailing zeros variants
      const asNum = Number(n);
      if (!Number.isNaN(asNum) && (allowed.has(String(asNum)) || allowed.has(String(Math.round(asNum))))) {
        continue;
      }
      mismatches.push(n);
    }
  }
  return { ok: mismatches.length === 0, mismatches, found };
}

/**
 * Guard AI text against engine numbers; returns whether a regenerate is needed.
 */
export function guardAiText(text, engineNumbers) {
  const allowed = buildAllowedNumbers(engineNumbers);
  return checkNumbers(text, allowed);
}
