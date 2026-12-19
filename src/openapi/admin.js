import { registry } from './registry.js';
import { z } from './zod.js';
import { ErrorResponseSchema } from '../validation/health.js';

const AdminUserSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
    email: z.string().email(),
    role: z.enum(['admin', 'member']),
  })
  .openapi('AdminUser');

const SessionResponseSchema = z
  .object({
    user: AdminUserSchema,
  })
  .openapi('AdminSessionResponse');

const SignInBodySchema = z
  .object({
    email: z.string().email(),
    password: z.string(),
    code: z.string(),
  })
  .openapi('AdminSignInBody');

function json(schema) {
  return { content: { 'application/json': { schema } } };
}

const err = {
  400: { description: 'Validation error', ...json(ErrorResponseSchema) },
  401: { description: 'Unauthorized', ...json(ErrorResponseSchema) },
  403: { description: 'Forbidden / CSRF / role', ...json(ErrorResponseSchema) },
  404: { description: 'Not found', ...json(ErrorResponseSchema) },
};

const cookieSecurity = [{ AdminSession: [], AdminCsrf: [] }];

function path(opts) {
  registry.registerPath({
    ...opts,
    security: opts.security === null ? undefined : opts.security || cookieSecurity,
  });
}

// --- Auth ---
path({
  method: 'post',
  path: '/api/admin/auth/sign-in',
  tags: ['Admin Auth'],
  summary: 'Sign in with email, password and TOTP or recovery code',
  security: null,
  request: { body: { content: { 'application/json': { schema: SignInBodySchema } } } },
  responses: {
    200: {
      description: 'Signed in',
      ...json(
        z.object({
          user: AdminUserSchema,
          csrf: z.string(),
        }),
      ),
    },
    ...err,
  },
});

path({
  method: 'post',
  path: '/api/admin/auth/sign-out',
  tags: ['Admin Auth'],
  summary: 'Sign out and revoke session',
  responses: { 200: { description: 'Signed out', ...json(z.object({ ok: z.boolean() })) }, ...err },
});

path({
  method: 'get',
  path: '/api/admin/auth/session',
  tags: ['Admin Auth'],
  summary: 'Current session user',
  security: [{ AdminSession: [] }],
  responses: { 200: { description: 'Session', ...json(SessionResponseSchema) }, 401: err[401] },
});

path({
  method: 'post',
  path: '/api/admin/auth/forgot-password',
  tags: ['Admin Auth'],
  summary: 'Request password reset email (always 200)',
  security: null,
  request: {
    body: { content: { 'application/json': { schema: z.object({ email: z.string().email() }) } } },
  },
  responses: { 200: { description: 'Accepted', ...json(z.object({ ok: z.boolean() })) } },
});

path({
  method: 'post',
  path: '/api/admin/auth/reset-password',
  tags: ['Admin Auth'],
  summary: 'Reset password with token',
  security: null,
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            token: z.string(),
            password: z.string(),
            passwordConfirm: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: { 200: { description: 'Password updated', ...json(z.object({ ok: z.boolean() })) }, ...err },
});

path({
  method: 'get',
  path: '/api/admin/auth/invite/{token}',
  tags: ['Admin Auth'],
  summary: 'Validate invite token (72 hours)',
  security: null,
  request: { params: z.object({ token: z.string() }) },
  responses: {
    200: {
      description: 'Invite valid',
      ...json(
        z.object({
          email: z.string(),
          name: z.string(),
          role: z.string(),
          expiresAt: z.string(),
        }),
      ),
    },
    ...err,
  },
});

for (const [method, suffix, summary] of [
  ['post', '/password', 'Set password during invite'],
  ['post', '/totp', 'Create TOTP secret; returns QR data URL'],
  ['post', '/verify', 'Verify TOTP code'],
  ['post', '/recovery-codes', 'Generate 10 recovery codes (shown once)'],
  ['post', '/finish', 'Finish invite and create session'],
]) {
  path({
    method,
    path: `/api/admin/auth/invite/{token}${suffix}`,
    tags: ['Admin Auth'],
    summary,
    security: null,
    request: { params: z.object({ token: z.string() }) },
    responses: { 200: { description: 'OK', ...json(z.object({}).passthrough()) }, ...err },
  });
}

// --- Leads ---
path({
  method: 'get',
  path: '/api/admin/leads',
  tags: ['Admin Leads'],
  summary: 'List leads with filters',
  request: {
    query: z.object({
      search: z.string().optional(),
      outcome: z.enum(['all', 'toSend', 'call', 'report', 'summary']).optional(),
      status: z.string().optional(),
      page: z.coerce.number().optional(),
      pageSize: z.coerce.number().optional(),
    }),
  },
  responses: {
    200: {
      description: 'Lead rows',
      ...json(z.object({ rows: z.array(z.object({}).passthrough()), total: z.number() })),
    },
    ...err,
  },
});

path({
  method: 'get',
  path: '/api/admin/leads/kpis',
  tags: ['Admin Leads'],
  summary: 'Lead KPI counters',
  responses: { 200: { description: 'KPIs', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'get',
  path: '/api/admin/leads/{id}',
  tags: ['Admin Leads'],
  summary: 'Lead detail',
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: { 200: { description: 'Lead', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'delete',
  path: '/api/admin/leads/{id}',
  tags: ['Admin Leads'],
  summary: 'Delete lead (Admin only)',
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: { 200: { description: 'Deleted', ...json(z.object({ ok: z.boolean() })) }, ...err },
});

path({
  method: 'get',
  path: '/api/admin/leads/{id}/updates',
  tags: ['Admin Leads'],
  summary: 'Remarks history',
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: { 200: { description: 'Updates', ...json(z.object({ updates: z.array(z.any()) })) }, ...err },
});

path({
  method: 'post',
  path: '/api/admin/leads/{id}/updates',
  tags: ['Admin Leads'],
  summary: 'Add status/remark update',
  request: {
    params: z.object({ id: z.string().uuid() }),
    body: {
      content: {
        'application/json': {
          schema: z.object({ status: z.string().optional(), remark: z.string().optional() }),
        },
      },
    },
  },
  responses: { 201: { description: 'Created', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'get',
  path: '/api/admin/reports/{id}/summary',
  tags: ['Admin Leads'],
  summary: 'Report summary markdown',
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: { 200: { description: 'Summary', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'get',
  path: '/api/admin/reports/{id}/detail',
  tags: ['Admin Leads'],
  summary: 'Detailed report JSON for preview',
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: { 200: { description: 'Detail', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'get',
  path: '/api/admin/reports/{id}/download',
  tags: ['Admin Leads'],
  summary: 'Download PPTX or PDF',
  request: {
    params: z.object({ id: z.string().uuid() }),
    query: z.object({ format: z.enum(['pptx', 'pdf']) }),
  },
  responses: {
    200: { description: 'File stream' },
    ...err,
  },
});

path({
  method: 'post',
  path: '/api/admin/reports/{id}/mark-emailed',
  tags: ['Admin Leads'],
  summary: 'Mark report as emailed',
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: { 200: { description: 'Marked', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'delete',
  path: '/api/admin/reports/{id}/mark-emailed',
  tags: ['Admin Leads'],
  summary: 'Undo mark as emailed',
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: { 200: { description: 'Undone', ...json(z.object({}).passthrough()) }, ...err },
});

// --- Users ---
path({
  method: 'get',
  path: '/api/admin/users',
  tags: ['Admin Users'],
  summary: 'List users (Admin only)',
  responses: { 200: { description: 'Users', ...json(z.object({ users: z.array(z.any()) })) }, ...err },
});

path({
  method: 'post',
  path: '/api/admin/users',
  tags: ['Admin Users'],
  summary: 'Create user and send invite',
  request: {
    body: {
      content: {
        'application/json': {
          schema: z.object({
            name: z.string(),
            email: z.string().email(),
            role: z.enum(['admin', 'member']),
          }),
        },
      },
    },
  },
  responses: { 201: { description: 'Created', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'patch',
  path: '/api/admin/users/{id}',
  tags: ['Admin Users'],
  summary: 'Update role or active flag',
  request: {
    params: z.object({ id: z.string().uuid() }),
    body: {
      content: {
        'application/json': {
          schema: z.object({
            role: z.enum(['admin', 'member']).optional(),
            active: z.boolean().optional(),
          }),
        },
      },
    },
  },
  responses: { 200: { description: 'Updated', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'post',
  path: '/api/admin/users/{id}/resend-invite',
  tags: ['Admin Users'],
  summary: 'Resend invite email',
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: { 200: { description: 'Sent', ...json(z.object({ ok: z.boolean() })) }, ...err },
});

path({
  method: 'post',
  path: '/api/admin/users/{id}/reset-authenticator',
  tags: ['Admin Users'],
  summary: 'Clear TOTP; user re-enrols at next sign-in',
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: { 200: { description: 'Reset', ...json(z.object({ ok: z.boolean() })) }, ...err },
});

// --- Settings ---
path({
  method: 'get',
  path: '/api/admin/settings',
  tags: ['Admin Settings'],
  summary: 'Get settings (secrets masked)',
  responses: { 200: { description: 'Settings', ...json(z.object({ settings: z.record(z.any()) })) }, ...err },
});

path({
  method: 'put',
  path: '/api/admin/settings',
  tags: ['Admin Settings'],
  summary: 'Update settings',
  request: { body: { content: { 'application/json': { schema: z.record(z.any()) } } } },
  responses: { 200: { description: 'Updated', ...json(z.object({ settings: z.record(z.any()) })) }, ...err },
});

path({
  method: 'post',
  path: '/api/admin/settings/test-ai',
  tags: ['Admin Settings'],
  summary: 'Test AI provider connection',
  responses: { 200: { description: 'Result', ...json(z.object({ ok: z.boolean() }).passthrough()) }, ...err },
});

path({
  method: 'get',
  path: '/api/admin/defaults',
  tags: ['Admin Settings'],
  summary: 'Current defaults version',
  responses: { 200: { description: 'Defaults', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'post',
  path: '/api/admin/defaults',
  tags: ['Admin Settings'],
  summary: 'Create a new defaults version',
  request: { body: { content: { 'application/json': { schema: z.object({}).passthrough() } } } },
  responses: { 201: { description: 'Created', ...json(z.object({}).passthrough()) }, ...err },
});

path({
  method: 'post',
  path: '/api/admin/settings/report-template',
  tags: ['Admin Settings'],
  summary: 'Upload report PPTX template (multipart)',
  responses: { 200: { description: 'Stored', ...json(z.object({ name: z.string(), path: z.string() })) }, ...err },
});
