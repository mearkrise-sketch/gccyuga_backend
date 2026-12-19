import { callOne, callRows } from './call.js';

export function getByEmail(email) {
  return callOne('sp_user_get_by_email', [email]);
}

export function get(id) {
  return callOne('sp_user_get', [id]);
}

export function list() {
  return callRows('sp_users_list');
}

export function create(name, email, role, by) {
  return callOne('sp_user_create', [name, email, role, by]);
}

export function setActive(id, active, by) {
  return callOne('sp_user_set_active', [id, active ? 1 : 0, by]);
}

export function setRole(id, role, by) {
  return callOne('sp_user_set_role', [id, role, by]);
}

export function setPassword(id, hash) {
  return callOne('sp_user_set_password', [id, hash]);
}

export function setTotp(id, secretEnc, enabled) {
  return callOne('sp_user_set_totp', [id, secretEnc, enabled ? 1 : 0]);
}

export function resetAuthenticator(id, by) {
  return callOne('sp_user_reset_authenticator', [id, by]);
}

export function loginFailure(id) {
  return callOne('sp_login_failure', [id]);
}

export function loginSuccess(id) {
  return callOne('sp_login_success', [id]);
}

export function totpMarkUsed(userId, step) {
  return callOne('sp_totp_mark_used', [userId, step]);
}

export function recoveryCodesReplace(userId, hashes) {
  return callRows('sp_recovery_codes_replace', [userId, JSON.stringify(hashes)]);
}

export function recoveryCodeUse(userId, hash) {
  return callOne('sp_recovery_code_use', [userId, hash]);
}

export function inviteCreate(userId, tokenHash, expires) {
  return callOne('sp_invite_create', [userId, tokenHash, expires]);
}

export function inviteGetValid(tokenHash) {
  return callOne('sp_invite_get_valid', [tokenHash]);
}

export function inviteUse(id) {
  return callOne('sp_invite_use', [id]);
}

export function passwordResetCreate(userId, tokenHash, expires) {
  return callOne('sp_password_reset_create', [userId, tokenHash, expires]);
}

export function passwordResetGetValid(tokenHash) {
  return callOne('sp_password_reset_get_valid', [tokenHash]);
}

export function passwordResetUse(id) {
  return callOne('sp_password_reset_use', [id]);
}

export function sessionCreate(id, userId, expires, ip, ua) {
  return callOne('sp_session_create', [id, userId, expires, ip, ua]);
}

export function sessionGet(id) {
  return callOne('sp_session_get', [id]);
}

export function sessionTouch(id) {
  return callOne('sp_session_touch', [id]);
}

export function sessionRevoke(id) {
  return callOne('sp_session_revoke', [id]);
}

export function sessionRevokeAll(userId) {
  return callOne('sp_session_revoke_all_for_user', [userId]);
}
