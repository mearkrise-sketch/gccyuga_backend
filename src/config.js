import dotenv from 'dotenv';

dotenv.config();

function requiredInProduction(name, value) {
  if (process.env.NODE_ENV === 'production' && !value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value || '';
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  isDev: (process.env.NODE_ENV || 'development') !== 'production',
  port: Number(process.env.PORT || 4000),
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:4000',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  sessionSecret: requiredInProduction('SESSION_SECRET', process.env.SESSION_SECRET),
  encryptionKey: process.env.ENCRYPTION_KEY || '',
  databaseUrl: process.env.DATABASE_URL || '',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'gccyuga',
    password: process.env.DB_PASSWORD || 'gccyuga',
    database: process.env.DB_NAME || 'gccyuga',
  },
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || '',
  },
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  version: process.env.npm_package_version || '0.1.0',
  /** Shared golden fixture version; bump when golden.json changes. */
  fixtureVersion: process.env.FIXTURE_VERSION || '1.0.0',
};
