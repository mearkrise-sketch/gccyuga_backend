import { generateSecret, generateSync, generateURI, verifySync } from 'otplib';
import QRCode from 'qrcode';
import { createHash, randomBytes } from 'node:crypto';

const PRODUCT = 'GCCYuga Admin';

export function newTotpSecret() {
  return generateSecret();
}

export function totpUri(email, secret) {
  return generateURI({
    issuer: PRODUCT,
    label: String(email),
    secret,
  });
}

export async function totpQrDataUrl(email, secret) {
  const uri = totpUri(email, secret);
  const dataUrl = await QRCode.toDataURL(uri, { margin: 1, width: 220 });
  return { uri, dataUrl, secret };
}

/**
 * Verify TOTP with ±1 step (30s) drift. Returns { ok, timeStep } or { ok: false }.
 */
export function verifyTotp(secret, code) {
  const token = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(token)) return { ok: false };
  const result = verifySync({
    secret,
    token,
    epochTolerance: 30,
  });
  if (!result?.valid) return { ok: false };
  return { ok: true, timeStep: result.timeStep };
}

export function currentTotp(secret) {
  return generateSync({ secret });
}

/** Ten recovery codes as XXXX-XXXX, plus sha256 hashes for storage. */
export function generateRecoveryCodes(count = 10) {
  const codes = [];
  const hashes = [];
  for (let i = 0; i < count; i += 1) {
    const raw = randomBytes(4).toString('hex').toUpperCase();
    const code = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    codes.push(code);
    hashes.push(hashRecoveryCode(code));
  }
  return { codes, hashes };
}

export function hashRecoveryCode(code) {
  const normalised = String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return createHash('sha256').update(normalised).digest('hex');
}

export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}
