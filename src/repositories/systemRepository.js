import { callOne, callRows } from './call.js';

export function auditAdd(userId, action, targetType, targetId, ip, meta) {
  return callOne('sp_audit_add', [
    userId,
    action,
    targetType,
    targetId,
    ip,
    meta == null ? null : JSON.stringify(meta),
  ]);
}

export function settingsGetAll() {
  return callRows('sp_settings_get_all');
}

export function settingSet(key, value, isSecret, by) {
  return callOne('sp_setting_set', [
    key,
    JSON.stringify(value),
    isSecret ? 1 : 0,
    by,
  ]);
}

export function promptGetActive(key) {
  return callOne('sp_prompt_get_active', [key]);
}

export function aiCallLog(entry) {
  return callOne('sp_ai_call_log', [
    entry.assessmentId ?? null,
    entry.kind,
    entry.provider,
    entry.model ?? null,
    entry.tokensIn ?? null,
    entry.tokensOut ?? null,
    entry.costEst ?? null,
    entry.ms ?? null,
    entry.ok ? 1 : 0,
    entry.error ?? null,
  ]);
}

export function retentionPurge(months) {
  return callOne('sp_retention_purge', [months]);
}
