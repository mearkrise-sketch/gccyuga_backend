import { createHash } from 'node:crypto';

export function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function hashIp(ip) {
  if (!ip) return null;
  return sha256(`ip:${ip}`);
}
