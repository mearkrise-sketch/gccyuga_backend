/**
 * snake_case → camelCase for object keys (shallow + nested arrays/objects).
 * @param {unknown} value
 * @returns {unknown}
 */
export function toCamelCase(value) {
  if (Array.isArray(value)) {
    return value.map((item) => toCamelCase(item));
  }
  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    /** @type {Record<string, unknown>} */
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      const camel = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
      out[camel] = toCamelCase(val);
    }
    return out;
  }
  return value;
}
