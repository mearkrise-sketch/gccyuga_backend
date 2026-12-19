import * as systemRepository from '../repositories/systemRepository.js';
import { AnthropicProvider } from './AnthropicProvider.js';
import { FixtureProvider } from './FixtureProvider.js';
import { OpenAiProvider } from './OpenAiProvider.js';
import { getAiSettings } from './settings.js';
import { fixturesAllowed } from '../services/searchCacheMeta.js';
import { logger } from '../utils/logger.js';

export const TIMEOUTS = {
  search: 90_000,
  summary: 45_000,
  report: 180_000,
};

/**
 * @returns {Promise<import('./AiProvider.js').AiProvider>}
 */
export async function getProvider() {
  if (fixturesAllowed()) {
    return new FixtureProvider();
  }
  if (process.env.AI_FIXTURES === '1') {
    logger.warn(
      'AI_FIXTURES=1 ignored outside NODE_ENV=test or E2E_TEST=1 — using live AI providers',
    );
  }
  const settings = await getAiSettings();
  if (settings.provider === 'openai') {
    return new OpenAiProvider({ apiKey: settings.openaiKey, model: settings.openaiModel });
  }
  return new AnthropicProvider({
    apiKey: settings.anthropicKey,
    model: settings.anthropicModel,
  });
}

/**
 * Secondary provider when the primary fails with billing / credit / auth issues.
 * @returns {Promise<import('./AiProvider.js').AiProvider | null>}
 */
async function getFailoverProvider(primaryName) {
  if (fixturesAllowed()) return null;
  const settings = await getAiSettings();
  if (primaryName === 'anthropic' && settings.openaiKey) {
    return new OpenAiProvider({ apiKey: settings.openaiKey, model: settings.openaiModel });
  }
  if (primaryName === 'openai' && settings.anthropicKey) {
    return new AnthropicProvider({
      apiKey: settings.anthropicKey,
      model: settings.anthropicModel,
    });
  }
  return null;
}

function isRetryableProviderError(error) {
  const msg = String(error || '').toLowerCase();
  return (
    msg.includes('credit') ||
    msg.includes('billing') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('429') ||
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('missing') ||
    msg.includes('api key')
  );
}

/**
 * Call AI with one retry, optional provider failover, timeout, zod validation, and sp_ai_call_log.
 */
export async function callAi({
  kind,
  system,
  user,
  schema,
  assessmentId = null,
  timeoutMs,
}) {
  let provider = await getProvider();
  const msLimit = timeoutMs || TIMEOUTS[kind] || 60_000;
  let last = null;
  let triedFailover = false;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    last = await provider.complete({ kind, system, user, timeoutMs: msLimit });
    if (last.ok) {
      try {
        const data = schema ? schema.parse(last.data) : last.data;
        await logCall({
          assessmentId,
          kind,
          provider: last.provider,
          model: last.model,
          tokensIn: last.tokensIn,
          tokensOut: last.tokensOut,
          costEst: last.costEst,
          ms: last.ms,
          ok: true,
          error: null,
        });
        return { ...last, data };
      } catch (err) {
        last = {
          ...last,
          ok: false,
          error: err.message || 'Schema validation failed',
        };
      }
    }

    if (!triedFailover && isRetryableProviderError(last?.error)) {
      const failover = await getFailoverProvider(last?.provider || 'anthropic');
      if (failover) {
        logger.warn(
          { from: last?.provider, error: last?.error },
          'Primary AI provider failed; trying failover provider',
        );
        provider = failover;
        triedFailover = true;
        attempt -= 1; // allow two attempts on the failover provider
        continue;
      }
    }
  }

  await logCall({
    assessmentId,
    kind,
    provider: last?.provider || 'unknown',
    model: last?.model || 'unknown',
    tokensIn: last?.tokensIn,
    tokensOut: last?.tokensOut,
    costEst: last?.costEst,
    ms: last?.ms || 0,
    ok: false,
    error: last?.error || 'AI call failed',
  });
  throw new Error(last?.error || 'AI call failed');
}

async function logCall(entry) {
  await systemRepository.aiCallLog(entry);
}
