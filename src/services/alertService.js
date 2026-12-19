import nodemailer from 'nodemailer';
import { config } from '../config.js';
import * as systemRepository from '../repositories/systemRepository.js';
import { logger } from '../utils/logger.js';

/**
 * Internal new-lead alert only (never to the visitor).
 */
export async function sendNewLeadAlert({ lead, assessment, estimate }) {
  try {
    const settings = await systemRepository.settingsGetAll();
    const emailsSetting = settings.find((s) => s.settingKey === 'alert_emails');
    let recipients = [];
    try {
      const parsed = emailsSetting?.valueJson;
      recipients = Array.isArray(parsed) ? parsed : JSON.parse(parsed || '[]');
    } catch {
      recipients = [];
    }
    recipients = (recipients || []).filter((e) => typeof e === 'string' && e.includes('@'));
    if (recipients.length === 0) {
      logger.info({ leadId: lead.id }, 'new lead alert skipped (no alert_emails)');
      return;
    }

    if (!config.smtp.host) {
      logger.info(
        {
          leadId: lead.id,
          recipientCount: recipients.length,
          hasEstimate: Boolean(estimate),
        },
        'new lead alert (SMTP not configured — logged only)',
      );
      return;
    }

    const transport = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: Number(config.smtp.port) === 465,
      auth: config.smtp.user
        ? { user: config.smtp.user, pass: config.smtp.password }
        : undefined,
    });

    const subject = `New GCCYuga lead: ${assessment.companyName || assessment.websiteDomain}`;
    const body = [
      `Organisation: ${assessment.companyName || assessment.websiteDomain}`,
      `Outcome: ${lead.choice}`,
      `Email: ${lead.workEmail}`,
      estimate
        ? `Estimate: ~US$${(Number(estimate.savingK) / 1000).toFixed(1)}m · ${estimate.toIndia} roles · ${estimate.sites} sites`
        : 'Estimate: pending',
      `Open: ${config.appBaseUrl}/admin/leads/${lead.id}`,
    ].join('\n');

    await transport.sendMail({
      from: config.smtp.from || config.smtp.user,
      to: recipients.slice(0, 2).join(', '),
      subject,
      text: body,
    });
  } catch (err) {
    logger.warn({ err }, 'failed to send new-lead alert');
  }
}
