import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

function transport() {
  if (!config.smtp.host) return null;
  return nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: Number(config.smtp.port) === 465,
    auth: config.smtp.user
      ? { user: config.smtp.user, pass: config.smtp.password }
      : undefined,
  });
}

/**
 * Internal staff email only (invites, password resets). Never to visitors.
 */
export async function sendStaffMail({ to, subject, text }) {
  const tx = transport();
  if (!tx) {
    // Never log recipient addresses or message bodies (may contain invite/reset tokens).
    logger.info({ subject, hasRecipient: Boolean(to) }, 'staff mail (SMTP not configured — logged only)');
    return { logged: true };
  }
  await tx.sendMail({
    from: config.smtp.from || config.smtp.user,
    to,
    subject,
    text,
  });
  return { sent: true };
}

export async function sendInviteEmail({ to, name, token }) {
  const link = `${config.appBaseUrl}/admin/invite/${token}`;
  return sendStaffMail({
    to,
    subject: 'Your GCCYuga Admin invite',
    text: [
      `Hello ${name},`,
      '',
      'You have been invited to GCCYuga Admin. Open this link within 72 hours to finish setup:',
      link,
      '',
      'If you were not expecting this, ignore the email.',
    ].join('\n'),
  });
}

export async function sendPasswordResetEmail({ to, token }) {
  const link = `${config.appBaseUrl}/admin/reset-password/${token}`;
  return sendStaffMail({
    to,
    subject: 'Reset your GCCYuga Admin password',
    text: [
      'Use this link within 1 hour to set a new password:',
      link,
      '',
      'Your authenticator stays the same. If you did not ask for this, ignore the email.',
    ].join('\n'),
  });
}
