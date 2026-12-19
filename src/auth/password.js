/** Password rules: ≥14 chars, upper, lower, number, symbol, no spaces. */

export function passwordRules(password) {
  const p = String(password ?? '');
  return {
    length: p.length >= 14,
    upper: /[A-Z]/.test(p),
    lower: /[a-z]/.test(p),
    number: /\d/.test(p),
    symbol: /[^A-Za-z0-9\s]/.test(p),
    noSpaces: !/\s/.test(p) && p.length > 0,
  };
}

export function isPasswordValid(password) {
  const r = passwordRules(password);
  return Object.values(r).every(Boolean);
}

export function passwordValidationMessage(password) {
  if (!password) return 'Enter your password';
  if (!isPasswordValid(password)) return 'Your password must meet all five rules';
  return null;
}
