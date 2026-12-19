import { randomUUID } from 'node:crypto';
import * as assessmentsRepository from '../repositories/assessmentsRepository.js';
import * as jobsRepository from '../repositories/jobsRepository.js';
import * as reportsRepository from '../repositories/reportsRepository.js';
import * as systemRepository from '../repositories/systemRepository.js';
import { REPORT_STEPS, resolveReportAiMeta, runReportJob } from '../jobs/reportJob.js';
import { getModel } from './modelService.js';
import { logger } from '../utils/logger.js';

export { REPORT_STEPS };

export async function startGenerate(assessmentId) {
  await getModel(assessmentId);
  const a = await assessmentsRepository.get(assessmentId);
  const prompt = await systemRepository.promptGetActive('summary');
  const ai = await resolveReportAiMeta();
  const report = await reportsRepository.create(
    assessmentId,
    null,
    prompt?.version || 1,
    a.defaultsVersion,
    ai.provider,
    ai.model,
  );
  const jobId = randomUUID();
  await jobsRepository.createJob(jobId, assessmentId, 'report');
  await assessmentsRepository.setStatus(assessmentId, 'generating');

  setImmediate(() => {
    void runReportJob({ jobId, assessmentId, reportId: report.id }).catch((err) =>
      logger.error({ err, assessmentId }, 'report job failed'),
    );
  });

  return { reportId: report.id, jobId };
}

export async function getSummary(assessmentId) {
  const a = await assessmentsRepository.get(assessmentId);
  const report = await reportsRepository.getSummary(assessmentId);
  let numbers = null;
  try {
    const model = await assessmentsRepository.getModel(assessmentId);
    if (model.totals) {
      numbers = {
        people: model.totals.people,
        toIndia: model.totals.toIndia,
        savingK: model.totals.savingK,
        savingPct: model.totals.savingPct,
        readinessBand: model.totals.readinessBand,
        sites: model.totals.sites,
      };
    }
  } catch {
    /* ignore */
  }

  return {
    status: report?.status || a.status,
    summaryMd: report?.summaryMd || null,
    numbers,
    reportId: report?.id || null,
  };
}
