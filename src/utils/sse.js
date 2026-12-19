/**
 * @param {import('express').Response} res
 */
export function initSse(res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();
}

/**
 * @param {import('express').Response} res
 * @param {string} event
 * @param {unknown} data
 */
export function sendSse(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

/**
 * @param {import('express').Response} res
 * @param {number} [ms]
 */
export function startSseHeartbeat(res, ms = 15_000) {
  const timer = setInterval(() => {
    if (res.writableEnded) {
      clearInterval(timer);
      return;
    }
    res.write(`: heartbeat ${Date.now()}\n\n`);
  }, ms);
  res.on('close', () => clearInterval(timer));
  return timer;
}
