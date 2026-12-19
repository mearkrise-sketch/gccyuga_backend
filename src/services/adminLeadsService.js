import { createReadStream, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as assessmentsRepository from '../repositories/assessmentsRepository.js';
import * as leadsRepository from '../repositories/leadsRepository.js';
import * as reportsRepository from '../repositories/reportsRepository.js';
import * as systemRepository from '../repositories/systemRepository.js';
import { buildPdf } from '../reports/pdfBuilder.js';
import { buildPptx } from '../reports/pptxBuilder.js';
import { fallbackDetail } from '../jobs/reportJob.js';
import { getModel } from './modelService.js';
import { usdM } from '../engine/presenter.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

function detailHasPlaceholders(detailed) {
  const sections = detailed?.sections;
  if (!Array.isArray(sections) || sections.length === 0) return true;
  return sections.some((s) =>
    /pending validation|ai report step was unavailable|section \d+ pending/i.test(
      String(s?.markdown || ''),
    ),
  );
}

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

function clientIp(req) {
  return req.ip || req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || null;
}

const OUTCOME_MAP = {
  all: { outcome: null, toSendOnly: false },
  toSend: { outcome: null, toSendOnly: true },
  call: { outcome: 'call', toSendOnly: false },
  report: { outcome: 'report', toSendOnly: false },
  summary: { outcome: 'summary', toSendOnly: false },
};

export async function listLeads(query) {
  const mapped = OUTCOME_MAP[query.outcome || 'all'] || OUTCOME_MAP.all;
  return leadsRepository.adminList({
    search: query.search || null,
    outcome: mapped.outcome,
    status: query.status && query.status !== 'all' ? query.status : null,
    toSendOnly: mapped.toSendOnly,
    page: Number(query.page) || 1,
    pageSize: Number(query.pageSize) || 20,
  });
}

export async function kpis() {
  return leadsRepository.adminKpis();
}

export async function getLead(id) {
  const data = await leadsRepository.adminGet(id);
  if (!data.lead) throw new NotFoundError('LEAD_NOT_FOUND', 'Lead not found');
  return data;
}

export async function deleteLead(req, id) {
  if (String(req.adminUser.role).toLowerCase() !== 'admin') {
    throw new ForbiddenError('FORBIDDEN', 'Admin only');
  }
  await leadsRepository.remove(id, req.adminUser.id);
  await systemRepository.auditAdd(
    req.adminUser.id,
    'lead.delete',
    'lead',
    id,
    clientIp(req),
    null,
  );
  return { ok: true };
}

export async function listUpdates(id) {
  await getLead(id);
  return leadsRepository.listUpdates(id);
}

export async function addUpdate(req, id, body) {
  if (!body?.status && !body?.remark) {
    throw new ValidationError('REMARK_REQUIRED', 'Add a status change or a remark');
  }
  const row = await leadsRepository.addUpdate(
    id,
    body.status || null,
    body.remark || null,
    req.adminUser.id,
  );
  await systemRepository.auditAdd(
    req.adminUser.id,
    'lead.update',
    'lead',
    id,
    clientIp(req),
    { status: body.status, remark: body.remark },
  );
  return row;
}

export async function getReportSummary(reportId) {
  const report = await reportsRepository.get(reportId);
  return {
    id: report.id,
    assessmentId: report.assessmentId,
    status: report.status,
    summaryMd: report.summaryMd,
    generatedAt: report.generatedAt,
  };
}

export async function getReportDetail(reportId) {
  let report = await reportsRepository.get(reportId);
  let detailed = report.detailedJson;
  if (typeof detailed === 'string') {
    try {
      detailed = JSON.parse(detailed);
    } catch {
      detailed = null;
    }
  }
  if (detailHasPlaceholders(detailed)) {
    try {
      report = await repairReportContent(reportId);
      detailed = report.detailedJson;
      if (typeof detailed === 'string') {
        try {
          detailed = JSON.parse(detailed);
        } catch {
          /* keep */
        }
      }
    } catch (err) {
      logger.warn({ err, reportId }, 'Could not repair placeholder report detail');
    }
  }
  return {
    id: report.id,
    assessmentId: report.assessmentId,
    status: report.status,
    detailed,
    summaryMd: report.summaryMd,
    generatedAt: report.generatedAt,
  };
}

/** Rebuild summary/detail (+ files) from model when AI left placeholders. */
export async function repairReportContent(reportId) {
  const report = await reportsRepository.get(reportId);
  const assessment = await assessmentsRepository.get(report.assessmentId);
  const model = await getModel(report.assessmentId);
  const totals = model.totals || {};
  const fixed = {
    people: Number(totals.people) || 0,
    toIndia: Number(totals.toIndia) || 0,
    savingK: Number(totals.savingK) || 0,
    savingPct: Number(totals.savingPct) || 0,
    savingPctRounded: Math.round(Number(totals.savingPct) || 0),
    savingUsdM: totals.savingK != null ? usdM(Number(totals.savingK), 1) : null,
    sites: Number(totals.sites) || 0,
    costTodayK: Number(totals.costTodayK) || 0,
    readinessBand: totals.readinessBand || 'partner',
  };
  const name = assessment.companyName || assessment.websiteDomain || 'Company';
  const summaryMd = [
    `# ${name}: GCC opportunity`,
    '',
    '## The case',
    '',
    `Moving about **${fixed.toIndia} roles** to India could save roughly **US$${fixed.savingUsdM ?? '—'} m** a year (${fixed.savingPctRounded}% on the work that moves).`,
    '',
    `**Readiness:** ${fixed.readinessBand} · **India sites:** ${fixed.sites === 2 ? '2 cities' : fixed.sites === 1 ? '1 city' : 'Partner'}`,
    '',
    '## Disclaimer',
    '',
    'Figures are calculated from your model inputs and sector defaults. They are estimates only — not financial advice.',
  ].join('\n');
  const detailed = {
    ...fallbackDetail(assessment, fixed),
    totals,
    rows: model.results || [],
    fixedNumbers: fixed,
  };
  await reportsRepository.setSummary(reportId, summaryMd);
  await reportsRepository.setDetail(reportId, detailed);

  const outDir = join(root, 'storage', 'reports', reportId);
  mkdirSync(outDir, { recursive: true });
  const pptxPath = join(outDir, 'report.pptx');
  const pdfPath = join(outDir, 'report.pdf');
  await buildPptx({
    reportId,
    companyName: name,
    summaryMd,
    detailed,
    totals,
    outPath: pptxPath,
  });
  await buildPdf({
    pptxPath,
    outPath: pdfPath,
    title: `${name} — GCC report`,
    body: summaryMd,
  });
  await reportsRepository.setFiles(
    reportId,
    `storage/reports/${reportId}/report.pptx`,
    `storage/reports/${reportId}/report.pdf`,
  );
  await reportsRepository.setStatus(reportId, 'ready');
  logger.info({ reportId }, 'Repaired placeholder report content');
  return reportsRepository.get(reportId);
}

/**
 * If PPTX/PDF were never written (AI outage / failed job), rebuild from the
 * assessment model + any stored summary/detail (or deterministic templates).
 */
export async function ensureReportFiles(reportId) {
  let report = await reportsRepository.get(reportId);
  const pptxAbs = report.pptxPath ? join(root, report.pptxPath) : null;
  const pdfAbs = report.pdfPath ? join(root, report.pdfPath) : null;
  if (
    report.pptxPath &&
    report.pdfPath &&
    pptxAbs &&
    pdfAbs &&
    existsSync(pptxAbs) &&
    existsSync(pdfAbs)
  ) {
    return report;
  }

  const assessmentId = report.assessmentId;
  const assessment = await assessmentsRepository.get(assessmentId);
  const model = await getModel(assessmentId);
  const totals = model.totals || {};
  const fixed = {
    people: Number(totals.people) || 0,
    toIndia: Number(totals.toIndia) || 0,
    savingK: Number(totals.savingK) || 0,
    savingPct: Number(totals.savingPct) || 0,
    savingPctRounded: Math.round(Number(totals.savingPct) || 0),
    savingUsdM: totals.savingK != null ? usdM(Number(totals.savingK), 1) : null,
    sites: Number(totals.sites) || 0,
    costTodayK: Number(totals.costTodayK) || 0,
    readinessBand: totals.readinessBand || 'partner',
  };
  const name = assessment.companyName || assessment.websiteDomain || 'Company';

  let summaryMd = report.summaryMd;
  if (!summaryMd) {
    summaryMd = [
      `# ${name}: GCC opportunity`,
      '',
      `## The case`,
      '',
      `Moving about **${fixed.toIndia} roles** to India could save roughly **US$${fixed.savingUsdM ?? '—'} m** a year (${fixed.savingPctRounded}% on the work that moves).`,
      '',
      `**Readiness:** ${fixed.readinessBand} · **India sites:** ${fixed.sites === 2 ? '2 cities' : fixed.sites === 1 ? '1 city' : 'Partner'}`,
      '',
      `## Disclaimer`,
      '',
      'Figures are calculated from your model inputs and sector defaults. They are estimates only — not financial advice.',
    ].join('\n');
    await reportsRepository.setSummary(reportId, summaryMd);
  }

  let detailed = report.detailedJson;
  if (typeof detailed === 'string') {
    try {
      detailed = JSON.parse(detailed);
    } catch {
      detailed = null;
    }
  }
  if (!detailed?.sections?.length || detailHasPlaceholders(detailed)) {
    detailed = {
      ...fallbackDetail(assessment, fixed),
      totals,
      rows: model.results || [],
      fixedNumbers: fixed,
    };
    await reportsRepository.setDetail(reportId, detailed);
    if (!summaryMd || /GCC opportunity/.test(summaryMd) === false) {
      summaryMd = [
        `# ${name}: GCC opportunity`,
        '',
        '## The case',
        '',
        `Moving about **${fixed.toIndia} roles** to India could save roughly **US$${fixed.savingUsdM ?? '—'} m** a year (${fixed.savingPctRounded}% on the work that moves).`,
        '',
        `**Readiness:** ${fixed.readinessBand} · **India sites:** ${fixed.sites === 2 ? '2 cities' : fixed.sites === 1 ? '1 city' : 'Partner'}`,
        '',
        '## Disclaimer',
        '',
        'Figures are calculated from your model inputs and sector defaults. They are estimates only — not financial advice.',
      ].join('\n');
      await reportsRepository.setSummary(reportId, summaryMd);
    }
  }

  const outDir = join(root, 'storage', 'reports', reportId);
  mkdirSync(outDir, { recursive: true });
  const pptxPath = join(outDir, 'report.pptx');
  const pdfPath = join(outDir, 'report.pdf');

  await buildPptx({
    reportId,
    companyName: name,
    summaryMd,
    detailed,
    totals,
    outPath: pptxPath,
  });
  await buildPdf({
    pptxPath,
    outPath: pdfPath,
    title: `${name} — GCC report`,
    body: summaryMd,
  });

  const relPptx = `storage/reports/${reportId}/report.pptx`;
  const relPdf = `storage/reports/${reportId}/report.pdf`;
  await reportsRepository.setFiles(reportId, relPptx, relPdf);
  await reportsRepository.setStatus(reportId, 'ready');
  logger.info({ reportId, assessmentId }, 'Rebuilt missing report PPTX/PDF for download');
  return reportsRepository.get(reportId);
}

export async function downloadReport(req, res, reportId, format) {
  const fmt = format === 'pdf' ? 'pdf' : format === 'pptx' ? 'pptx' : null;
  if (!fmt) throw new ValidationError('VALIDATION_ERROR', 'format must be pptx or pdf');
  let report = await reportsRepository.get(reportId);
  let rel = fmt === 'pptx' ? report.pptxPath : report.pdfPath;
  let abs = rel ? join(root, rel) : null;
  if (!rel || !abs || !existsSync(abs)) {
    try {
      report = await ensureReportFiles(reportId);
      rel = fmt === 'pptx' ? report.pptxPath : report.pdfPath;
      abs = rel ? join(root, rel) : null;
    } catch (err) {
      logger.warn({ err, reportId }, 'Could not rebuild report files');
      throw new NotFoundError('FILE_NOT_FOUND', 'Report file not ready');
    }
  }
  if (!rel || !abs || !existsSync(abs)) {
    throw new NotFoundError('FILE_NOT_FOUND', 'Report file not ready');
  }

  await reportsRepository.logDownload(reportId, fmt, req.adminUser.id);
  await systemRepository.auditAdd(
    req.adminUser.id,
    'report.download',
    'report',
    reportId,
    clientIp(req),
    { format: fmt },
  );

  const filename = `gccyuga-report.${fmt}`;
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${filename}"`,
  );
  res.setHeader(
    'Content-Type',
    fmt === 'pdf'
      ? 'application/pdf'
      : 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  );
  createReadStream(abs).pipe(res);
}

export async function markEmailed(req, reportId) {
  const row = await reportsRepository.markEmailed(reportId, req.adminUser.id);
  // SP also writes audit without IP; add a complementary entry with IP for the audit NFR.
  await systemRepository.auditAdd(
    req.adminUser.id,
    'report.mark_emailed',
    'report',
    reportId,
    clientIp(req),
    null,
  );
  return row;
}

export async function unmarkEmailed(req, reportId) {
  const row = await reportsRepository.unmarkEmailed(reportId, req.adminUser.id);
  await systemRepository.auditAdd(
    req.adminUser.id,
    'report.unmark_emailed',
    'report',
    reportId,
    clientIp(req),
    null,
  );
  return row;
}
