import nodemailer from 'nodemailer';
import { config } from '../config.js';

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, SMTP_SECURE } = process.env;
const secure = SMTP_SECURE === 'true';
const transport = SMTP_HOST && SMTP_FROM ? nodemailer.createTransport({
  host: SMTP_HOST,
  port: Number(SMTP_PORT || (secure ? 465 : 587)),
  secure,
  requireTLS: !secure,
  disableFileAccess: true,
  disableUrlAccess: true,
  auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
  connectionTimeout: 8000,
  greetingTimeout: 8000,
  socketTimeout: 10000,
}) : null;

export async function emailCredentials({ email, name, temporary, reset = false }) {
  if (!transport) return 'unconfigured';
  try {
    const base = config.appUrl.endsWith('/') ? config.appUrl : config.appUrl + '/';
    const loginUrl = new URL('auth/login', base).href;
    const result = await transport.sendMail({
      from: SMTP_FROM, to: { address: email, name },
      subject: reset ? 'GF-IMS temporary password reset' : 'Your GF-IMS faculty account',
      text: [
        `Hello ${name},`, '',
        reset ? 'Your GF-IMS password has been reset.' : 'Your guest faculty account is ready.',
        `Sign in: ${loginUrl}`,
        `Email: ${email}`,
        `Temporary password: ${temporary}`, '',
        'You will be asked to choose a new password after signing in.',
      ].join('\n'),
    });
    return result.accepted.length > 0 ? 'sent' : 'failed';
  } catch (error) {
    console.error('SMTP delivery failed', error.code || error.name);
    return 'failed';
  }
}
