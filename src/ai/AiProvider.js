/**
 * @typedef {object} AiCallOptions
 * @property {string} kind - search | summary | report
 * @property {string} system
 * @property {string} user
 * @property {object} [schema] - JSON schema hint
 * @property {number} timeoutMs
 * @property {string} [assessmentId]
 */

/**
 * @typedef {object} AiCallResult
 * @property {unknown} data
 * @property {string} provider
 * @property {string} model
 * @property {number} [tokensIn]
 * @property {number} [tokensOut]
 * @property {number} [costEst]
 * @property {number} ms
 * @property {boolean} ok
 * @property {string} [error]
 */

/**
 * @interface AiProvider
 */
export class AiProvider {
  /**
   * @param {AiCallOptions} _opts
   * @returns {Promise<AiCallResult>}
   */
  async complete(_opts) {
    throw new Error('Not implemented');
  }
}
