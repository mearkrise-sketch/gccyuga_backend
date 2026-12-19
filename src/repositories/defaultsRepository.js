import { call, callOne } from './call.js';

export async function getCurrent() {
  const [version, functions, domainMix, countries, shiftRules, coverageAddons] = await call(
    'sp_defaults_get_current',
  );
  return {
    version: version?.[0] ?? null,
    functions: functions || [],
    domainMix: domainMix || [],
    countries: countries || [],
    shiftRules: shiftRules || [],
    coverageAddons: coverageAddons || [],
  };
}

export async function getVersion(version) {
  const [row, functions, domainMix, countries, shiftRules, coverageAddons] = await call(
    'sp_defaults_get_version',
    [version],
  );
  return {
    version: row?.[0] ?? null,
    functions: functions || [],
    domainMix: domainMix || [],
    countries: countries || [],
    shiftRules: shiftRules || [],
    coverageAddons: coverageAddons || [],
  };
}

export async function createVersion(json, userId) {
  return callOne('sp_defaults_create_version', [
    typeof json === 'string' ? json : JSON.stringify(json),
    userId,
  ]);
}
