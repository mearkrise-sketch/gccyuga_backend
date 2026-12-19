import * as assessmentsRepository from '../repositories/assessmentsRepository.js';
import * as leadsRepository from '../repositories/leadsRepository.js';
import { getPool } from '../db/pool.js';
import { emailDomain, isValidEmail } from '../utils/domain.js';
import { ValidationError } from '../utils/errors.js';
import { sendNewLeadAlert } from './alertService.js';

const CHOICES = new Set(['report', 'call', 'summary']);

/** Attach any assessment-scoped report (created at generate time) to the new lead. */
async function linkAssessmentReports(assessmentId, leadId) {
  const pool = getPool();
  await pool.query(
    `UPDATE reports SET lead_id = ? WHERE assessment_id = ? AND lead_id IS NULL`,
    [leadId, assessmentId],
  );
}

export async function createLead(assessmentId, { email, consent, choice }) {
  if (!consent) {
    throw new ValidationError('VALIDATION_ERROR', 'Consent is required');
  }
  if (!isValidEmail(email)) {
    throw new ValidationError('VALIDATION_ERROR', 'Enter a valid work email address');
  }
  if (!CHOICES.has(choice)) {
    throw new ValidationError('VALIDATION_ERROR', 'Invalid lead choice');
  }

  const a = await assessmentsRepository.get(assessmentId);
  const domainMatch = emailDomain(email) === String(a.websiteDomain || '').toLowerCase();
  const lead = await leadsRepository.create(assessmentId, email, domainMatch, choice);
  await linkAssessmentReports(assessmentId, lead.id);

  let estimate = null;
  try {
    const model = await assessmentsRepository.getModel(assessmentId);
    if (model.totals) {
      estimate = {
        savingK: model.totals.savingK,
        toIndia: model.totals.toIndia,
        sites: model.totals.sites,
      };
    }
  } catch {
    /* ignore */
  }

  void sendNewLeadAlert({ lead, assessment: a, estimate });

  return {
    leadId: lead.id,
    emailDomainMatch: Boolean(lead.emailDomainMatch),
    choice: lead.choice,
  };
}

export async function setCall(leadId, details) {
  const required = [
    'fullName',
    'role',
    'phone',
    'timeframe',
    'preferredDay',
    'preferredSlot',
    'timezone',
  ];
  for (const key of required) {
    if (!details[key]) {
      throw new ValidationError('VALIDATION_ERROR', `${key} is required`);
    }
  }
  const call = await leadsRepository.setCall(leadId, details);
  return call;
}

export async function requestReport(leadId) {
  return leadsRepository.requestReport(leadId);
}
