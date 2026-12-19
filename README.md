# GCCYuga Backend

Express API for GCCYuga for Organisations (Node.js 20, MySQL 8, Redis / BullMQ).

## Quick start

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate
npm run dev
```

- Health: http://localhost:4000/api/health
- Swagger: http://localhost:4000/api/docs
- OpenAPI JSON: http://localhost:4000/api/openapi.json

## Database

```bash
npm run db:migrate   # migrations → procedures → seeds
npm run db:reset     # drop/recreate DB then migrate (development/test only)
npm run db:seed      # seeds only (including admin invite if missing)
```

On first seed, the runner prints a one-time **admin invite token** for `admin@meark.org`.

SQL layout:

- `db/migrations/` — versioned table DDL
- `db/procedures/` — one procedure per file (`DROP` + `CREATE`, no `DELIMITER`)
- `db/seeds/` — idempotent reference data

## Scripts

```bash
npm run openapi:write
npm run lint
npm test
npm run worker          # BullMQ worker (includes daily retention.purge → sp_retention_purge)
```

## Hardening (Phase 8)

- Rate limits on assessment create, assessment routes, public leads/defaults, auth + invite
- Helmet with HSTS in production; 1 MB JSON body limit; PPTX/POTX upload type + 15 MB size
- CSRF double-submit suite in `test/csrf.test.js`
- Daily BullMQ repeatable job `retention.purge` (03:00 UTC) using Settings `retention_months`
- Pino redacts emails, passwords, tokens; audit log covers sign-in, user/settings changes, downloads, mark-emailed, status updates
- OWASP checklist: `docs/owasp-checklist.md`

Also fix the accidental March date:
