import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { callAi, TIMEOUTS } from '../ai/client.js';
import { DetailedReportSchema, SummaryResultSchema } from '../ai/schemas.js';
import { getAiSettings } from '../ai/settings.js';
import { usdM } from '../engine/presenter.js';
import * as assessmentsRepository from '../repositories/assessmentsRepository.js';
import * as jobsRepository from '../repositories/jobsRepository.js';
import * as reportsRepository from '../repositories/reportsRepository.js';
import { buildPdf } from '../reports/pdfBuilder.js';
import { buildPptx } from '../reports/pptxBuilder.js';
import { guardAiText } from '../reports/numberGuard.js';
import { getModel } from '../services/modelService.js';
import { fixturesAllowed } from '../services/searchCacheMeta.js';
import { logger } from '../utils/logger.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

export const REPORT_STEPS = [
  { key: 'profile', label: 'Reading your profile and model' },
  { key: 'ownership', label: 'Weighing ownership options and city pairs' },
  { key: 'rollout', label: 'Planning the roll-out and first roles' },
  { key: 'risks', label: 'Checking risks, data and workforce' },
  { key: 'writing', label: 'Writing your summary and detailed report' },
];

const DETAIL_TITLES = [
  'Executive summary',
  'Company at a glance',
  'GCC scope and savings by function',
  'Savings year by year',
  'When a GCC makes sense, and why two cities',
  'Ownership options',
  'City pair and set-up',
  'Time zones and shifts',
  'Bringing the vendor team in-house',
  '36-month roadmap',
  'Risks and safeguards',
  'Decision requested',
];

/**
 * Generate summary + 12-section detail, guard numbers, then PPTX + PDF.
 */
export async function runReportJob({ jobId, assessmentId, reportId }) {
  try {
    await reportsRepository.setStatus(reportId, 'writing');
    const model = await getModel(assessmentId);
    const assessment = await assessmentsRepository.get(assessmentId);
    const fixed = fixedNumbers(model);
    const engineNumbers = {
      totals: {
        people: fixed.people,
        toIndia: fixed.toIndia,
        savingK: fixed.savingK,
        savingPct: fixed.savingPct,
        sites: fixed.sites,
        costTodayK: fixed.costTodayK,
        savingPctOfRevenue: fixed.savingPctOfRevenue,
        readinessBand: fixed.readinessBand,
      },
      rows: (model.results || []).map((r) => ({
        toIndia: num(r.toIndia),
        people: num(r.people),
        savingK: num(r.savingK),
        savingPct: num(r.savingPct),
        costTodayK: num(r.costTodayK),
      })),
    };

    const total = REPORT_STEPS.length;
    for (let i = 0; i < total; i += 1) {
      const step = REPORT_STEPS[i];
      const pct = Math.round(((i + 1) / total) * 100);
      await jobsRepository.addEvent(jobId, step.key, step.label, null, pct);

      if (step.key === 'writing') {
        const summaryMd = await writeGuardedSummary({
          assessmentId,
          assessment,
          fixed,
          engineNumbers,
        });
        await reportsRepository.setSummary(reportId, summaryMd);
        await jobsRepository.addEvent(jobId, 'summaryReady', 'Summary ready', '1', pct);

        const detailed = await writeGuardedDetail({
          assessmentId,
          assessment,
          fixed,
          engineNumbers,
        });
        await reportsRepository.setDetail(reportId, {
          ...detailed,
          totals: engineNumbers.totals,
          rows: engineNumbers.rows,
          fixedNumbers: fixed,
        });

        const outDir = join(root, 'storage', 'reports', reportId);
        mkdirSync(outDir, { recursive: true });
        const pptxPath = join(outDir, 'report.pptx');
        const pdfPath = join(outDir, 'report.pdf');

        await buildPptx({
          reportId,
          companyName: assessment.companyName || assessment.websiteDomain,
          summaryMd,
          detailed,
          totals: engineNumbers.totals,
          outPath: pptxPath,
        });
        await buildPdf({
          pptxPath,
          outPath: pdfPath,
          title: `${assessment.companyName || assessment.websiteDomain} — GCC report`,
          body: summaryMd,
        });

        const relPptx = `storage/reports/${reportId}/report.pptx`;
        const relPdf = `storage/reports/${reportId}/report.pdf`;
        await reportsRepository.setFiles(reportId, relPptx, relPdf);
      }
    }

    await reportsRepository.setStatus(reportId, 'ready');
    await jobsRepository.finishJob(jobId, 'done', null);
    await assessmentsRepository.setStatus(assessmentId, 'done');
  } catch (err) {
    logger.error({ err, assessmentId, reportId }, 'ReportJob failed');
    await reportsRepository.setStatus(reportId, 'failed').catch(() => {});
    await jobsRepository.finishJob(jobId, 'failed', err.message || 'report failed');
    await assessmentsRepository.setStatus(assessmentId, 'failed').catch(() => {});
    throw err;
  }
}

async function writeGuardedSummary({ assessmentId, assessment, fixed, engineNumbers }) {
  const user = buildSummaryUser(assessment, fixed);
  try {
    let result = await callAi({
      kind: 'summary',
      assessmentId,
      timeoutMs: TIMEOUTS.summary,
      schema: SummaryResultSchema,
      system: SUMMARY_SYSTEM,
      user,
    });
    let guard = guardAiText(result.data.summaryMd, engineNumbers);
    if (!guard.ok) {
      logger.warn({ mismatches: guard.mismatches }, 'Summary number guard failed; regenerating once');
      result = await callAi({
        kind: 'summary',
        assessmentId,
        timeoutMs: TIMEOUTS.summary,
        schema: SummaryResultSchema,
        system:
          SUMMARY_SYSTEM +
          '\nCRITICAL: use ONLY the FIXED_NUMBERS values; invent no other figures.',
        user: `${user}\n\nPrevious draft had invalid numbers: ${guard.mismatches.join(', ')}. Rewrite using only FIXED_NUMBERS.`,
      });
      guard = guardAiText(result.data.summaryMd, engineNumbers);
      if (!guard.ok) {
        logger.error({ mismatches: guard.mismatches }, 'Summary number guard failed after regenerate');
        return fallbackSummary(assessment, fixed);
      }
    }
    return result.data.summaryMd;
  } catch (err) {
    // Credits / outages must not block PPTX/PDF — use deterministic template.
    logger.warn({ err, assessmentId }, 'Summary AI failed; using template fallback');
    return fallbackSummary(assessment, fixed);
  }
}

async function writeGuardedDetail({ assessmentId, assessment, fixed, engineNumbers }) {
  const user = buildDetailUser(assessment, fixed);
  try {
    let result = await callAi({
      kind: 'report',
      assessmentId,
      timeoutMs: TIMEOUTS.report,
      schema: DetailedReportSchema,
      system: DETAIL_SYSTEM,
      user,
    });
    let text = (result.data.sections || []).map((s) => s.markdown).join('\n');
    let guard = guardAiText(text, engineNumbers);
    if (!guard.ok) {
      logger.warn({ mismatches: guard.mismatches }, 'Detail number guard failed; regenerating once');
      result = await callAi({
        kind: 'report',
        assessmentId,
        timeoutMs: TIMEOUTS.report,
        schema: DetailedReportSchema,
        system:
          DETAIL_SYSTEM +
          '\nCRITICAL: use ONLY the FIXED_NUMBERS values; invent no other figures.',
        user: `${user}\n\nPrevious draft had invalid numbers: ${guard.mismatches.join(', ')}. Rewrite using only FIXED_NUMBERS.`,
      });
      text = (result.data.sections || []).map((s) => s.markdown).join('\n');
      guard = guardAiText(text, engineNumbers);
      if (!guard.ok) {
        logger.error({ mismatches: guard.mismatches }, 'Detail number guard failed after regenerate');
        return fallbackDetail(assessment, fixed);
      }
    }
    return ensureTwelveSections(result.data, assessment, fixed);
  } catch (err) {
    logger.warn({ err, assessmentId }, 'Detail AI failed; using template fallback');
    return fallbackDetail(assessment, fixed);
  }
}

function isPlaceholderMarkdown(md) {
  const t = String(md || '').trim();
  if (!t) return true;
  return (
    /pending validation/i.test(t) ||
    /section \d+ pending/i.test(t) ||
    /ai report step was unavailable/i.test(t)
  );
}

function ensureTwelveSections(detailed, assessment = null, fixed = null) {
  const byNum = new Map((detailed.sections || []).map((s) => [s.num, s]));
  const fallback =
    assessment && fixed ? fallbackDetailSections(assessment, fixed) : null;
  const sections = DETAIL_TITLES.map((title, i) => {
    const num = i + 1;
    const existing = byNum.get(num);
    const md = existing?.markdown;
    if (existing && !isPlaceholderMarkdown(md)) {
      return {
        num,
        title: existing.title || title,
        markdown: md,
      };
    }
    const fromFallback = fallback?.find((s) => s.num === num);
    return {
      num,
      title: fromFallback?.title || existing?.title || title,
      markdown:
        fromFallback?.markdown ||
        existing?.markdown ||
        `_TO VALIDATE: content for “${title}” was not available._`,
    };
  });
  return { sections };
}

function fixedNumbers(model) {
  const t = model.totals || {};
  const savingK = num(t.savingK);
  const savingPct = num(t.savingPct);
  return {
    people: num(t.people),
    toIndia: num(t.toIndia),
    savingK,
    savingPct,
    savingPctRounded: Math.round(savingPct || 0),
    savingUsdM: savingK != null ? usdM(savingK, 1) : null,
    sites: num(t.sites),
    costTodayK: num(t.costTodayK),
    savingPctOfRevenue:
      t.savingPctOfRevenue == null ? null : Math.round(num(t.savingPctOfRevenue) * 10) / 10,
    readinessBand: t.readinessBand || 'partner',
  };
}

function buildSummaryUser(assessment, fixed) {
  const name = assessment.companyName || assessment.websiteDomain;
  return [
    `Company: ${name}`,
    `Industry: ${assessment.businessDomain || 'other'}`,
    `HQ: ${assessment.hqCountry || 'us'} · ${assessment.hqTz || ''}`,
    `FIXED_NUMBERS: ${JSON.stringify(fixed)}`,
    '',
    'Write the on-screen summary as Markdown with these sections (spec 7):',
    '1. Headline',
    '2. The case (lede with roles, saving, readiness)',
    '3. Why it fits (scale, savings source, time zones)',
    '4. When a GCC makes sense (bands)',
    '5. Two cities / ownership / rollout phases',
    '6. Saving by function (use only FIXED_NUMBERS totals)',
    '7. Safeguards and next step',
    '8. Disclaimer',
    'Use ONLY the numbers in FIXED_NUMBERS for every figure.',
  ].join('\n');
}

function buildDetailUser(assessment, fixed) {
  const name = assessment.companyName || assessment.websiteDomain;
  return [
    `Company: ${name}`,
    `Industry: ${assessment.businessDomain || 'other'}`,
    `Employees: ${assessment.employees ?? 'unknown'}`,
    `HQ: ${assessment.hqCity || ''} ${assessment.hqCountry || 'us'}`,
    `FIXED_NUMBERS: ${JSON.stringify(fixed)}`,
    '',
    'Write a detailed GCC report as JSON with exactly 12 sections (num, title, markdown).',
    'Titles:',
    ...DETAIL_TITLES.map((t, i) => `${i + 1}. ${t}`),
    'Use ONLY the numbers in FIXED_NUMBERS for every figure. Mark assumptions TO VALIDATE.',
  ].join('\n');
}

function fallbackSummary(assessment, fixed) {
  const name = assessment.companyName || assessment.websiteDomain;
  const saving =
    fixed.savingUsdM != null ? `US$${fixed.savingUsdM} m` : '—';
  return [
    `# ${name}: GCC opportunity`,
    '',
    `## The case`,
    '',
    `Moving about **${fixed.toIndia ?? '—'} roles** to India could save roughly **${saving}** a year (${fixed.savingPctRounded ?? '—'}% on the work that moves).`,
    '',
    `**Readiness:** ${fixed.readinessBand} · **India sites:** ${sitesLabel(fixed.sites)}`,
    '',
    `## Disclaimer`,
    '',
    'Figures are calculated from your model inputs and sector defaults. They are estimates only — not financial advice.',
  ].join('\n');
}

/** Full 12-section deterministic report when AI is unavailable. */
export function fallbackDetailSections(assessment, fixed) {
  const name = assessment.companyName || assessment.websiteDomain || 'the company';
  const saving = fixed.savingUsdM != null ? `US$${fixed.savingUsdM} m` : '—';
  const sites = sitesLabel(fixed.sites);
  const hq = [assessment.hqCity, assessment.hqCountry].filter(Boolean).join(', ') || 'HQ';
  const band = fixed.readinessBand || 'partner';
  const pct = fixed.savingPctRounded ?? '—';

  return [
    {
      num: 1,
      title: 'Executive summary',
      markdown: `${name} could move **${fixed.toIndia}** of **${fixed.people}** roles in scope to India. At steady state that saves **${saving}** a year (**${pct}%** on roles moved). Recommendation band: **${band}** (${sites}). Figures are from the GCC model for this assessment — TO VALIDATE with ${name}'s finance and operations leads.`,
    },
    {
      num: 2,
      title: 'Company at a glance',
      markdown: [
        `**Organisation:** ${name}`,
        `**Website:** ${assessment.websiteDomain || '—'}`,
        `**Industry (model):** ${assessment.businessDomain || 'other'}`,
        `**Headquarters:** ${hq}`,
        `**Employees (input):** ${assessment.employees ?? 'not set'}`,
        '',
        'Public financials may be incomplete; team sizes and costs use sector defaults where the company did not supply figures. TO VALIDATE.',
      ].join('\n'),
    },
    {
      num: 3,
      title: 'GCC scope and savings by function',
      markdown: [
        `About **${fixed.people}** roles are in the modelled scope; **${fixed.toIndia}** are planned for India.`,
        `Steady-state labour saving is about **${saving}** a year (**${pct}%** on the work that moves).`,
        `Today's modelled cost base for in-scope work is about **US$${fixed.costTodayK != null ? (Number(fixed.costTodayK) / 1000).toFixed(1) : '—'} m** a year.`,
        '',
        'Function-level headcount and share of GCC delivery follow the industry team mix adjusted on the model screen. TO VALIDATE each function with the client.',
      ].join('\n'),
    },
    {
      num: 4,
      title: 'Savings year by year',
      markdown: [
        'Year one typically saves little while India and onshore teams run in parallel.',
        `From steady state (about year 3), the model shows about **${saving}** a year.`,
        'Ramp assumptions: open roles and lower-risk functions first; expand after service quality and savings are proven. TO VALIDATE ramp timing with the client.',
      ].join('\n'),
    },
    {
      num: 5,
      title: 'When a GCC makes sense, and why two cities',
      markdown: [
        `- Under 25 roles → partner-run team for now.`,
        `- 25–75 roles → one city, often partner-built first.`,
        `- 75+ roles → two cities for continuity.`,
        '',
        `${name} is in the **${band}** band with **${fixed.toIndia}** roles to India → **${sites}**.`,
        'A second city reduces single-site disruption risk for critical work. TO VALIDATE city pair preferences.',
      ].join('\n'),
    },
    {
      num: 6,
      title: 'Ownership options',
      markdown: [
        'Common models: **captive**, **build-operate-transfer (BOT)**, **hybrid**, or **joint venture**.',
        `For ${name}, the right model depends on control needs, speed to stand-up, and whether vendor work is being brought in-house.`,
        'The detailed ownership choice is TO VALIDATE in a short workshop with finance, technology and HR.',
      ].join('\n'),
    },
    {
      num: 7,
      title: 'City pair and set-up',
      markdown: [
        `Recommendation shape: **${sites}**.`,
        'Typical pattern: a primary hub with deep talent (for example Hyderabad or Bengaluru) and a continuity site on a different power grid (for example Chennai, Pune or Coimbatore).',
        `Entity set-up, office, and hiring partners are TO VALIDATE against ${name}'s timelines and risk appetite.`,
      ].join('\n'),
    },
    {
      num: 8,
      title: 'Time zones and shifts',
      markdown: [
        `HQ context: **${hq}**. India overlap depends on the coverage hours chosen on the profile (business hours, extended, or 24×7).`,
        'Shift allowance in the model rises for extended and 24×7 cover. Few roles need night shifts if live overlap is limited to a shared half-day.',
        'Confirm which functions need live collaboration vs asynchronous hand-offs — TO VALIDATE.',
      ].join('\n'),
    },
    {
      num: 9,
      title: 'Bringing the vendor team in-house',
      markdown: [
        'If work sits with a vendor today, a GCC can replace or absorb that scope over time.',
        'Savings then come from both location and margin. If all in-scope work is own-staff today, savings are mainly location-driven.',
        `Current offshore setting for this assessment should be confirmed with ${name}. TO VALIDATE vendor contracts and transition risks.`,
      ].join('\n'),
    },
    {
      num: 10,
      title: '36-month roadmap',
      markdown: [
        '- **Months 0–6 — Build:** entity and site(s); start with open roles in IT, customer operations and finance where applicable.',
        '- **Months 6–18 — Bring in:** next wave of functions one at a time.',
        `- **Months 18–36 — Scale:** grow to about **${fixed.toIndia}** India roles and review further scope.`,
        '',
        'Exact sequencing is TO VALIDATE against hiring capacity and change management.',
      ].join('\n'),
    },
    {
      num: 11,
      title: 'Risks and safeguards',
      markdown: [
        `- Keep customer and financial data in ${name}'s systems; India teams work through secure access.`,
        '- Expand each phase only after service quality, security and savings are proven.',
        '- Onshore leaders stay accountable for each function throughout.',
        '',
        'Add client-specific regulatory and works-council constraints as TO VALIDATE items.',
      ].join('\n'),
    },
    {
      num: 12,
      title: 'Decision requested',
      markdown: [
        `Approve a **3–4 week validation** with ${name}'s finance, technology and operations leads: confirm headcount and costs by function, test which roles can move, and agree ownership model and city pair.`,
        '',
        'Estimates only · not financial advice. Numbers come from the GCCYuga model and sector defaults where public figures were missing.',
      ].join('\n'),
    },
  ];
}

export function fallbackDetail(assessment, fixed) {
  return { sections: fallbackDetailSections(assessment, fixed) };
}

function sitesLabel(sites) {
  if (Number(sites) === 2) return '2 cities';
  if (Number(sites) === 1) return '1 city';
  return 'Partner';
}

function num(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

const SUMMARY_SYSTEM = `You write GCC opportunity summaries for GCCYuga.
Return JSON { "summaryMd": "..." } in Markdown.
Every numeric figure MUST come from FIXED_NUMBERS in the user message — never invent numbers.
Keep prose plain and board-ready. End with the disclaimer that figures are estimates only.`;

const DETAIL_SYSTEM = `You write detailed GCC proposal reports for GCCYuga.
Return JSON { "sections": [ { "num": 1, "title": "...", "markdown": "..." }, ... ] } with exactly 12 sections.
Every numeric figure MUST come from FIXED_NUMBERS — never invent numbers.
Mark items that need client confirmation as TO VALIDATE.`;

/** Resolve provider labels for report row (called by service before create). */
export async function resolveReportAiMeta() {
  if (fixturesAllowed()) {
    return { provider: 'fixture', model: 'fixture-v1' };
  }
  const settings = await getAiSettings();
  if (settings.provider === 'openai') {
    return { provider: 'openai', model: settings.openaiModel };
  }
  return { provider: 'anthropic', model: settings.anthropicModel };
}
