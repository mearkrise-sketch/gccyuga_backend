import pino from 'pino';
import { config } from '../config.js';

/** Paths that must never appear in logs (emails, tokens, bodies, secrets). */
const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'req.body.password',
  'req.body.code',
  'req.body.email',
  'req.body.workEmail',
  'req.body.token',
  'password',
  'passwordHash',
  'totpSecret',
  'totp_secret_enc',
  'recoveryCodes',
  'text',
  'to',
  'recipients',
  'smtp.password',
  'anthropicApiKey',
  'openaiApiKey',
  'encryptionKey',
  'sessionSecret',
];

export const logger = pino({
  level: process.env.LOG_LEVEL || (config.isDev ? 'debug' : 'info'),
  redact: {
    paths: REDACT_PATHS,
    censor: '[Redacted]',
  },
  transport: config.isDev
    ? {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:standard' },
      }
    : undefined,
});
