import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../src/utils/errors.js';
import * as assessmentsRepository from '../src/repositories/assessmentsRepository.js';
import * as defaultsRepository from '../src/repositories/defaultsRepository.js';
import * as jobsRepository from '../src/repositories/jobsRepository.js';
import * as leadsRepository from '../src/repositories/leadsRepository.js';
import * as reportsRepository from '../src/repositories/reportsRepository.js';
import * as systemRepository from '../src/repositories/systemRepository.js';
import * as usersRepository from '../src/repositories/usersRepository.js';
import { closePool } from '../src/db/pool.js';
import { resetTestDatabase, uuid } from './helpers/db.js';

describe('stored procedures', () => {
  /** @type {string} */
  let adminId;

  beforeAll(async () => {
    await resetTestDatabase();
    const admin = await usersRepository.getByEmail('admin@meark.org');
    adminId = admin.id;
  }, 180_000);

  afterAll(async () => {
    await closePool();
  });

  describe('defaults', () => {
    it('gets current defaults with all sets', async () => {
      const d = await defaultsRepository.getCurrent();
      expect(d.version.version).toBe(1);
      expect(d.functions).toHaveLength(8);
      expect(d.domainMix.length).toBe(56);
      expect(d.countries).toHaveLength(10);
      expect(d.shiftRules).toHaveLength(3);
      expect(d.coverageAddons).toHaveLength(3);
    });

    it('creates a new defaults version from json patch', async () => {
      const created = await defaultsRepository.createVersion({ overhead_pct: 13 }, adminId);
      expect(created.version).toBe(2);
      expect(Number(created.overheadPct)).toBe(13);
      const v2 = await defaultsRepository.getVersion(2);
      expect(v2.functions).toHaveLength(8);
    });
  });

  describe('assessments, profile, model', () => {
    it('creates assessment and updates company/profile/model', async () => {
      const id = uuid();
      const a = await assessmentsRepository.create(id, 'crestviewfinancial.com', 'hash', 'vitest');
      expect(a.id).toBe(id);
      expect(a.status).toBe('searching');

      await assessmentsRepository.setStatus(id, 'profile');
      await assessmentsRepository.setInterests(id, ['Lower cost']);
      const company = await assessmentsRepository.updateCompany(id, {
        companyName: 'Crestview',
        businessDomain: 'bfs',
        hqCity: 'Charlotte',
        hqCountry: 'us',
        hqTz: 'US Eastern',
        hqGapHours: 10.5,
        coverage: 'ext',
        revenueValue: 1000000,
        revenueCurrency: 'USD',
        revenueYear: 2025,
        opexValue: null,
        staffCostsValue: null,
        employees: 2400,
      });
      expect(company.companyName).toBe('Crestview');
      expect(company.employees).toBe(2400);

      await assessmentsRepository.upsertField(id, {
        fieldKey: 'companyName',
        valueText: 'Crestview Financial',
        confidence: 'High',
        isDefault: false,
        editedByUser: true,
      });
      const country = await assessmentsRepository.upsertCountry(id, {
        countryCode: 'us',
        tzName: 'US Eastern',
        gapHours: 10.5,
        people: 1000,
      });
      expect(country.countryCode).toBe('us');
      await assessmentsRepository.upsertOffshore(id, {
        kind: 'vendor_india',
        vendorPeople: 250,
        vendorWork: 'Customer ops',
        confidence: 'Medium',
      });
      const profile = await assessmentsRepository.getProfile(id);
      expect(profile.fields).toHaveLength(1);
      expect(profile.countries).toHaveLength(1);
      expect(profile.offshore.kind).toBe('vendor_india');

      await assessmentsRepository.deleteCountry(id, country.id);
      const profile2 = await assessmentsRepository.getProfile(id);
      expect(profile2.countries).toHaveLength(0);

      const saved = await assessmentsRepository.saveModel(
        id,
        { domain: 'bfs', coverage: 'ext', overhead_pct: 12, vendor_margin_pct: 30 },
        [
          {
            function_id: 'it',
            source_kind: 'own',
            source_country: 'us',
            people_override: 336,
            cost_override_k: null,
            share_pct: 70,
          },
        ],
        [
          {
            function_id: 'it',
            people: 336,
            cost_today_k: 137,
            gcc_cost_k: 50,
            saving_per_person_k: 87,
            saving_pct: 61,
            to_india: 235,
            stay: 101,
            saving_k: 19600,
            kind_label: 'Own · US',
          },
        ],
        {
          people: 336,
          cost_today_k: 46032,
          to_india: 235,
          saving_k: 19600,
          saving_pct: 58,
          readiness_band: 'hub',
          sites: 2,
          saving_pct_of_revenue: null,
        },
      );
      expect(saved.inputs).toHaveLength(1);
      expect(saved.results[0].toIndia).toBe(235);
      expect(saved.totals.readinessBand).toBe('hub');
    });
  });

  describe('jobs and cache', () => {
    it('caches search and streams job events', async () => {
      const assessmentId = uuid();
      await assessmentsRepository.create(assessmentId, 'example.com', null, null);
      await jobsRepository.putSearchCache('example.com', { ok: true });
      const cached = await jobsRepository.getSearchCache('example.com', 30);
      expect(cached.domain).toBe('example.com');

      const jobId = uuid();
      await jobsRepository.createJob(jobId, assessmentId, 'search');
      const e1 = await jobsRepository.addEvent(jobId, 'company', 'Found company', 'Example', 20);
      const e2 = await jobsRepository.addEvent(jobId, 'hq', 'Found HQ', 'US', 40);
      const since = await jobsRepository.eventsSince(jobId, e1.id);
      expect(since).toHaveLength(1);
      expect(since[0].id).toBe(e2.id);
      const done = await jobsRepository.finishJob(jobId, 'done', null);
      expect(done.status).toBe('done');
      expect(Number(done.progressPct)).toBe(100);
    });
  });

  describe('leads and reports', () => {
    it('enforces one lead per assessment and update guards', async () => {
      const assessmentId = uuid();
      await assessmentsRepository.create(assessmentId, 'acme.com', null, null);
      await assessmentsRepository.updateCompany(assessmentId, {
        companyName: 'Acme',
        businessDomain: 'tech',
        hqCountry: 'us',
        coverage: 'biz',
        employees: 100,
      });

      const lead1 = await leadsRepository.create(assessmentId, 'a@acme.com', true, 'summary');
      const lead2 = await leadsRepository.create(assessmentId, 'b@acme.com', true, 'report');
      expect(lead2.id).toBe(lead1.id);
      expect(lead2.choice).toBe('report');

      await expect(leadsRepository.requestReport(lead1.id)).rejects.toBeInstanceOf(ValidationError);

      // fresh assessment for summary → report
      const a2 = uuid();
      await assessmentsRepository.create(a2, 'beta.com', null, null);
      const sLead = await leadsRepository.create(a2, 'c@beta.com', true, 'summary');
      const upgraded = await leadsRepository.requestReport(sLead.id);
      expect(upgraded.choice).toBe('report');

      await expect(leadsRepository.addUpdate(lead1.id, 'New', '', adminId)).rejects.toBeInstanceOf(
        ValidationError,
      );

      const upd = await leadsRepository.addUpdate(lead1.id, 'Contacted', 'Reached out', adminId);
      expect(upd.statusFrom).toBe('New');
      expect(upd.statusTo).toBe('Contacted');
      const updates = await leadsRepository.listUpdates(lead1.id);
      expect(updates[0].id).toBe(upd.id);

      await assessmentsRepository.saveModel(
        assessmentId,
        { domain: 'tech', coverage: 'biz', overhead_pct: 12, vendor_margin_pct: 30 },
        [],
        [],
        {
          people: 10,
          cost_today_k: 100,
          to_india: 5,
          saving_k: 50,
          saving_pct: 40,
          readiness_band: 'partner',
          sites: 0,
          saving_pct_of_revenue: null,
        },
      );

      const report = await reportsRepository.create(assessmentId, lead1.id, 1, 1, 'anthropic', 'test');
      await reportsRepository.setSummary(report.id, '# Hello');
      await reportsRepository.setStatus(report.id, 'ready');
      await reportsRepository.logDownload(report.id, 'pptx', adminId);
      await reportsRepository.markEmailed(report.id, adminId);
      await reportsRepository.unmarkEmailed(report.id, adminId);

      const list = await leadsRepository.adminList({ page: 1, pageSize: 50 });
      expect(list.total).toBeGreaterThan(0);
      const kpis = await leadsRepository.adminKpis();
      expect(kpis).toHaveProperty('reportsGenerated');
    });
  });

  describe('users auth guards', () => {
    it('rejects duplicate email', async () => {
      await expect(
        usersRepository.create('X', 'admin@meark.org', 'member', adminId),
      ).rejects.toBeInstanceOf(ConflictError);
    });

    it('blocks self-deactivate and last admin', async () => {
      await expect(usersRepository.setActive(adminId, false, adminId)).rejects.toBeInstanceOf(
        ForbiddenError,
      );

      const member = await usersRepository.create('Member', `m-${randomUUID()}@meark.org`, 'member', adminId);
      await expect(usersRepository.setRole(adminId, 'member', adminId)).rejects.toBeInstanceOf(
        ForbiddenError,
      );
      await usersRepository.setActive(member.id, false, adminId);
    });

    it('locks after 5 failures and marks TOTP reuse', async () => {
      const u = await usersRepository.create('Lock', `l-${randomUUID()}@meark.org`, 'member', adminId);
      for (let i = 0; i < 5; i += 1) {
        await usersRepository.loginFailure(u.id);
      }
      const locked = await usersRepository.get(u.id);
      expect(locked.failedAttempts).toBe(5);
      expect(locked.lockedUntil).toBeTruthy();
      await usersRepository.loginSuccess(u.id);

      await usersRepository.totpMarkUsed(u.id, 12345);
      await expect(usersRepository.totpMarkUsed(u.id, 12345)).rejects.toBeInstanceOf(ConflictError);
    });

    it('invite expiry and recovery codes', async () => {
      const u = await usersRepository.create('Inv', `i-${randomUUID()}@meark.org`, 'member', adminId);
      const hash = createHash('sha256').update('token').digest('hex');
      const expired = new Date(Date.now() - 60_000).toISOString().slice(0, 23).replace('T', ' ');
      await usersRepository.inviteCreate(u.id, hash, expired);
      await expect(usersRepository.inviteGetValid(hash)).rejects.toBeInstanceOf(NotFoundError);

      const goodHash = createHash('sha256').update('good').digest('hex');
      const future = new Date(Date.now() + 86400_000).toISOString().slice(0, 23).replace('T', ' ');
      const inv = await usersRepository.inviteCreate(u.id, goodHash, future);
      const valid = await usersRepository.inviteGetValid(goodHash);
      expect(valid.id).toBe(inv.id);
      await usersRepository.inviteUse(inv.id);
      await expect(usersRepository.inviteGetValid(goodHash)).rejects.toBeInstanceOf(NotFoundError);

      const codes = await usersRepository.recoveryCodesReplace(u.id, ['aaa', 'bbb']);
      expect(codes).toHaveLength(2);
      await usersRepository.recoveryCodeUse(u.id, 'aaa');
      await expect(usersRepository.recoveryCodeUse(u.id, 'aaa')).rejects.toBeInstanceOf(NotFoundError);
    });

    it('sessions create touch revoke', async () => {
      const sid = createHash('sha256').update(randomUUID()).digest('hex');
      const future = new Date(Date.now() + 86400_000).toISOString().slice(0, 23).replace('T', ' ');
      await usersRepository.sessionCreate(sid, adminId, future, '127.0.0.1', 'vitest');
      const s = await usersRepository.sessionGet(sid);
      expect(s.userId).toBe(adminId);
      await usersRepository.sessionTouch(sid);
      await usersRepository.sessionRevoke(sid);
      const gone = await usersRepository.sessionGet(sid);
      expect(gone).toBeNull();
    });
  });

  describe('system', () => {
    it('settings prompts audit ai log', async () => {
      await systemRepository.settingSet('product_name', 'GCCYuga Test', false, adminId);
      const settings = await systemRepository.settingsGetAll();
      expect(settings.some((s) => s.settingKey === 'product_name')).toBe(true);
      const prompt = await systemRepository.promptGetActive('search');
      expect(prompt.promptKey).toBe('search');
      await systemRepository.auditAdd(adminId, 'test.action', 'system', null, '127.0.0.1', { ok: 1 });
      await systemRepository.aiCallLog({
        kind: 'search',
        provider: 'anthropic',
        model: 'test',
        tokensIn: 1,
        tokensOut: 2,
        costEst: 0.01,
        ms: 10,
        ok: true,
      });
      const purged = await systemRepository.retentionPurge(240);
      expect(purged).toHaveProperty('leadsDeleted');
    });
  });
});
