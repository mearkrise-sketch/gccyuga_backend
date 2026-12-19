import { AiProvider } from './AiProvider.js';

export class AnthropicProvider extends AiProvider {
  /**
   * @param {{ apiKey: string, model: string }} opts
   */
  constructor(opts) {
    super();
    this.apiKey = opts.apiKey;
    this.model = opts.model;
  }

  async complete({ system, user, timeoutMs }) {
    const started = Date.now();
    if (!this.apiKey) {
      return {
        data: null,
        provider: 'anthropic',
        model: this.model,
        ms: Date.now() - started,
        ok: false,
        error: 'Missing Anthropic API key',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 4096,
          system,
          messages: [{ role: 'user', content: user }],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        return {
          data: null,
          provider: 'anthropic',
          model: this.model,
          ms: Date.now() - started,
          ok: false,
          error: json?.error?.message || `Anthropic HTTP ${res.status}`,
        };
      }
      const text = (json.content || []).map((c) => c.text || '').join('\n');
      const data = extractJson(text);
      return {
        data,
        provider: 'anthropic',
        model: this.model,
        tokensIn: json.usage?.input_tokens,
        tokensOut: json.usage?.output_tokens,
        costEst: null,
        ms: Date.now() - started,
        ok: true,
      };
    } catch (err) {
      return {
        data: null,
        provider: 'anthropic',
        model: this.model,
        ms: Date.now() - started,
        ok: false,
        error: err.name === 'AbortError' ? 'TIMEOUT' : err.message,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

function extractJson(text) {
  const trimmed = String(text || '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('AI response was not JSON');
  }
}
