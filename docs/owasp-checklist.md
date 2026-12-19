# OWASP Top 10 checklist (Phase 8)

Reviewed against [OWASP Top 10:2021](https://owasp.org/Top10/) for GCCYuga API + Admin.

| # | Category | Status | Notes |
|---|---|---|---|
| A01 | Broken Access Control | Mitigated | Admin routes require session + role; assessment cookie access; CSRF on mutating admin calls |
| A02 | Cryptographic Failures | Mitigated | Argon2id passwords; AES-GCM secrets at rest; HTTPS/HSTS in production; no secrets in repo |
| A03 | Injection | Mitigated | All DB access via stored procedures / parameterised calls; Zod validation on inputs |
| A04 | Insecure Design | Mitigated | Rate limits on public + auth endpoints; lockout after 5 failures; retention purge |
| A05 | Security Misconfiguration | Mitigated | Helmet (+ HSTS prod); `x-powered-by` off; 1 MB JSON limit; upload type/size checks |
| A06 | Vulnerable Components | Ongoing | Keep deps updated; run `npm audit` before releases |
| A07 | Identification & Authentication Failures | Mitigated | TOTP + password; invite flow; session idle 30m / absolute 12h; recovery codes |
| A08 | Software & Data Integrity Failures | Mitigated | CSRF double-submit; signed session cookie; no unsigned client-side privilege |
| A09 | Security Logging & Monitoring Failures | Mitigated | Audit log for sign-in/out, failures, lockouts, user/settings changes, downloads, mark-emailed, status updates; Pino redacts PII |
| A10 | Server-Side Request Forgery | Mitigated | Server does not fetch arbitrary visitor URLs for SSRF; AI search uses controlled providers |

**Review date:** 2026-12-18 · **Phase:** 8 Hardening
