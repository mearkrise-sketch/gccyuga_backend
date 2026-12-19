/**
 * Display rounding for engine outputs. Engine keeps full precision; UI/API summaries use this.
 */

/** US$k → US$m with fixed digits */
export function usdM(savingK, digits = 1) {
  return Number((Number(savingK) / 1000).toFixed(digits));
}

export function presentRow(row) {
  return {
    functionId: row.functionId,
    people: row.people,
    costTodayK: Math.round(row.costTodayK),
    sharePct: row.sharePct,
    toIndia: row.toIndia,
    savingPct: Math.round(row.savingPct),
    savingUsdM: usdM(row.savingK, row.functionId === 'cs' ? 2 : 1),
    kindLabel: row.kindLabel,
  };
}

export function presentTotals(totals) {
  return {
    people: totals.people,
    toIndia: totals.toIndia,
    costTodayUsdM: usdM(totals.costTodayK, 1),
    savingUsdM: usdM(totals.savingK, 1),
    savingPct: Math.round(totals.savingPct),
    readinessBand: totals.readinessBand,
    sites: totals.sites,
    savingPctOfRevenue:
      totals.savingPctOfRevenue == null ? null : Math.round(totals.savingPctOfRevenue * 10) / 10,
  };
}
