import argon2 from 'argon2';

export async function hashPassword(plain) {
  return argon2.hash(String(plain), { type: argon2.argon2id });
}

export async function verifyPassword(hash, plain) {
  if (!hash || !plain) return false;
  try {
    return await argon2.verify(String(hash), String(plain));
  } catch {
    return false;
  }
}
