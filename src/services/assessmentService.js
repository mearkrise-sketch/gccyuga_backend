import { randomUUID } from 'node:crypto';
import * as assessmentsRepository from '../repositories/assessmentsRepository.js';
import { normaliseDomain } from '../utils/domain.js';
import { hashIp } from '../utils/hash.js';
import { ValidationError } from '../utils/errors.js';
import { startSearch } from './searchService.js';

export async function createAssessment({ website, ip, userAgent }) {
  const normalised = normaliseDomain(website);
  if (!normalised.ok) {
    throw new ValidationError('VALIDATION_ERROR', normalised.error);
  }
  const id = randomUUID();
  const assessment = await assessmentsRepository.create(
    id,
    normalised.domain,
    hashIp(ip),
    userAgent ? String(userAgent).slice(0, 512) : null,
  );
  await startSearch(id, normalised.domain);
  return { id: assessment.id, status: assessment.status };
}

export async function getAssessmentSummary(id) {
  const a = await assessmentsRepository.get(id);
  return {
    id: a.id,
    status: a.status,
    websiteDomain: a.websiteDomain,
    companyName: a.companyName,
    businessDomain: a.businessDomain,
    hqCountry: a.hqCountry,
    employees: a.employees,
    coverage: a.coverage,
    defaultsVersion: a.defaultsVersion,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

export async function getProfile(id) {
  const a = await assessmentsRepository.get(id);
  const profile = await assessmentsRepository.getProfile(id);
  return {
    assessmentId: id,
    coverage: a.coverage,
    fields: profile.fields,
    countries: profile.countries,
    offshore: profile.offshore,
  };
}

export async function updateProfile(id, body) {
  const a = await assessmentsRepository.get(id);
  const coverage = body.coverage ?? a.coverage;

  if (body.company || body.fields) {
    const fieldMap = Object.fromEntries(
      (body.fields || []).map((f) => [f.fieldKey, f]),
    );
    await assessmentsRepository.updateCompany(id, {
      companyName: fieldMap.companyName?.valueText ?? body.companyName ?? a.companyName,
      businessDomain:
        fieldMap.businessDomain?.valueText ?? body.businessDomain ?? a.businessDomain,
      hqCity: fieldMap.hqCity?.valueText ?? body.hqCity ?? a.hqCity,
      hqCountry: fieldMap.hqCountry?.valueText ?? body.hqCountry ?? a.hqCountry,
      hqTz: fieldMap.hqTimeZone?.valueText ?? body.hqTz ?? a.hqTz,
      hqGapHours: body.hqGapHours ?? a.hqGapHours,
      coverage,
      revenueValue: fieldMap.revenue?.valueNum ?? body.revenueValue ?? a.revenueValue,
      revenueCurrency: body.revenueCurrency ?? a.revenueCurrency,
      revenueYear: fieldMap.revenueFy?.valueNum ?? body.revenueYear ?? a.revenueYear,
      opexValue: fieldMap.opex?.valueNum ?? body.opexValue ?? a.opexValue,
      staffCostsValue: fieldMap.staffCosts?.valueNum ?? body.staffCostsValue ?? a.staffCostsValue,
      employees: fieldMap.employees?.valueNum ?? body.employees ?? a.employees,
    });
  } else if (coverage && coverage !== a.coverage) {
    await assessmentsRepository.updateCompany(id, {
      companyName: a.companyName,
      businessDomain: a.businessDomain,
      hqCity: a.hqCity,
      hqCountry: a.hqCountry,
      hqTz: a.hqTz,
      hqGapHours: a.hqGapHours,
      coverage,
      revenueValue: a.revenueValue,
      revenueCurrency: a.revenueCurrency,
      revenueYear: a.revenueYear,
      opexValue: a.opexValue,
      staffCostsValue: a.staffCostsValue,
      employees: a.employees,
    });
  }

  for (const f of body.fields || []) {
    await assessmentsRepository.upsertField(id, {
      fieldKey: f.fieldKey,
      valueText: f.valueText ?? null,
      valueNum: f.valueNum ?? null,
      unit: f.unit ?? null,
      year: f.year ?? null,
      sourceUrl: f.sourceUrl ?? null,
      sourceTitle: f.sourceTitle ?? null,
      confidence: f.confidence ?? null,
      isDefault: Boolean(f.isDefault),
      editedByUser: true,
    });
  }

  if (Array.isArray(body.countries)) {
    const existing = (await assessmentsRepository.getProfile(id)).countries;
    for (const c of existing) {
      await assessmentsRepository.deleteCountry(id, c.id);
    }
    for (const c of body.countries) {
      await assessmentsRepository.upsertCountry(id, {
        countryCode: c.countryCode,
        tzName: c.tzName ?? null,
        gapHours: c.gapHours ?? null,
        people: c.people ?? null,
      });
    }
  }

  if (body.offshore) {
    await assessmentsRepository.upsertOffshore(id, {
      kind: body.offshore.kind,
      vendorPeople: body.offshore.vendorPeople ?? null,
      vendorWork: body.offshore.vendorWork ?? null,
      sourceUrl: body.offshore.sourceUrl ?? null,
      confidence: body.offshore.confidence ?? null,
    });
  }

  if (a.status === 'searching' || a.status === 'profile') {
    await assessmentsRepository.setStatus(id, 'profile');
  }

  return getProfile(id);
}

export async function setInterests(id, interests) {
  await assessmentsRepository.setInterests(id, interests);
  return { interests };
}
