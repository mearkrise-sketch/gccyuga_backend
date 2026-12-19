import { config } from '../config.js';
import * as systemRepository from '../repositories/systemRepository.js';
import { decryptSecret } from '../utils/crypto.js';

function parseJson(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

/**
 * Resolve AI provider settings (decrypted keys at use).
 */
export async function getAiSettings() {
  const rows = await systemRepository.settingsGetAll();
  const map = Object.fromEntries(rows.map((r) => [r.settingKey, r.valueJson]));

  const provider = String(parseJson(map.ai_provider, 'anthropic') || 'anthropic').replace(/"/g, '');
  const anthropicModel =
    String(parseJson(map.ai_anthropic_model, '') || '').replace(/"/g, '') || 'claude-sonnet-4-20250514';
  const openaiModel =
    String(parseJson(map.ai_openai_model, '') || '').replace(/"/g, '') || 'gpt-4o';

  let anthropicKey = null;
  let openaiKey = null;
  const encAnthropic = parseJson(map.ai_anthropic_key, null);
  const encOpenai = parseJson(map.ai_openai_key, null);
  if (typeof encAnthropic === 'string' && encAnthropic) {
    try {
      anthropicKey = decryptSecret(encAnthropic);
    } catch {
      anthropicKey = encAnthropic;
    }
  }
  if (typeof encOpenai === 'string' && encOpenai) {
    try {
      openaiKey = decryptSecret(encOpenai);
    } catch {
      openaiKey = encOpenai;
    }
  }

  anthropicKey = anthropicKey || config.anthropicApiKey || null;
  openaiKey = openaiKey || config.openaiApiKey || null;

  return {
    provider: provider === 'openai' ? 'openai' : 'anthropic',
    anthropicModel,
    openaiModel,
    anthropicKey,
    openaiKey,
  };
}
