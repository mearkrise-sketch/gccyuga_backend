import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { config } from '../config.js';
import { registry } from './registry.js';
import './assessments.js';
import './admin.js';

export function buildOpenApiDocument() {
  const generator = new OpenApiGeneratorV31(registry.definitions);
  const doc = generator.generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'GCCYuga for Organisations API',
      version: config.version,
      description:
        'Backend API for GCCYuga assessments, leads, admin, AI jobs and report generation.',
    },
    servers: [
      {
        url: config.appBaseUrl,
        description: config.isDev ? 'Local development' : 'Application',
      },
    ],
  });

  doc.components = doc.components || {};
  doc.components.securitySchemes = {
    ...(doc.components.securitySchemes || {}),
    AdminSession: {
      type: 'apiKey',
      in: 'cookie',
      name: 'gy_admin_session',
      description: 'Signed httpOnly admin session cookie (idle 30m, absolute 12h).',
    },
    AdminCsrf: {
      type: 'apiKey',
      in: 'header',
      name: 'X-CSRF-Token',
      description: 'Must match the gy_csrf cookie (double-submit).',
    },
  };
  return doc;
}
