const MULTI_PART_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'org.au', 'co.in', 'net.in', 'org.in',
  'co.jp', 'ne.jp', 'com.sg', 'com.br', 'com.mx', 'co.nz', 'co.za', 'com.cn', 'com.hk', 'co.kr',
  'com.my', 'co.id', 'com.ph', 'com.tr', 'co.il',
]);

/**
 * @param {string} input
 * @returns {{ ok: true, domain: string } | { ok: false, error: string }}
 */
export function normaliseDomain(input) {
  const raw = String(input || '').trim().toLowerCase();
  if (!raw) {
    return { ok: false, error: 'Enter your company website, for example yourcompany.com.' };
  }
  if (/\s/.test(raw) || raw.includes('@')) {
    return {
      ok: false,
      error: "That doesn't look like a website. Try something like yourcompany.com.",
    };
  }
  let host = raw.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  host = host.split(/[/?#]/)[0] ?? '';
  host = host.replace(/:\d+$/, '').replace(/\.$/, '');
  const labels = host.split('.');
  const valid =
    labels.length >= 2 &&
    labels.every((l) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l)) &&
    /^[a-z]{2,}$/.test(labels[labels.length - 1] ?? '');
  if (!valid) {
    return {
      ok: false,
      error: "That doesn't look like a website. Try something like yourcompany.com.",
    };
  }
  const lastTwo = labels.slice(-2).join('.');
  const take = MULTI_PART_SUFFIXES.has(lastTwo) && labels.length >= 3 ? 3 : 2;
  return { ok: true, domain: labels.slice(-take).join('.') };
}

export function companyNameFromDomain(domain) {
  const label = domain.split('.')[0] ?? domain;
  // k2consultinggroup → k2 consulting group
  const spaced = String(label)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(
      /(consulting|group|solutions|services|partners|capital|holdings|technologies|software|systems|corp|company|ltd|limited|inc|plc)(?=[a-z]|$)/gi,
      ' $1 ',
    )
    // Keep short brands like k2 / 3m intact; only split longer letter runs from digits.
    .replace(/([a-z]{3,})(\d)/gi, '$1 $2')
    .replace(/(\d)([a-z]{3,})/gi, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return spaced
    .split(' ')
    .filter(Boolean)
    .map((w) => {
      // k2, 3m, a1 → preserve alphanumerics as a brand token
      if (/^[a-z]*\d+[a-z]*$/i.test(w)) return w.toUpperCase();
      if (/^\d/.test(w)) return w.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(email || '').trim());
}

export function emailDomain(email) {
  const parts = String(email || '').trim().toLowerCase().split('@');
  return parts[1] || '';
}
