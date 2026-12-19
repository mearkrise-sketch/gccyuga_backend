import { AiProvider } from './AiProvider.js';

export class OpenAiProvider extends AiProvider {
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
        provider: 'openai',
        model: this.model,
        ms: Date.now() - started,
        ok: false,
        error: 'Missing OpenAI API key',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        return {
          data: null,
          provider: 'openai',
          model: this.model,
          ms: Date.now() - started,
          ok: false,
          error: json?.error?.message || `OpenAI HTTP ${res.status}`,
        };
      }
      const text = json.choices?.[0]?.message?.content || '{}';
      return {
        data: JSON.parse(text),
        provider: 'openai',
        model: this.model,
        tokensIn: json.usage?.prompt_tokens,
        tokensOut: json.usage?.completion_tokens,
        costEst: null,
        ms: Date.now() - started,
        ok: true,
      };
    } catch (err) {
      return {
        data: null,
        provider: 'openai',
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
