import { fileURLToPath } from 'node:url';
import { loadConfig } from '../lib/config.js';
import { createMailer } from '../lib/mailer.js';

try {
  const config = loadConfig(fileURLToPath(new URL('..', import.meta.url)));
  const mailer = createMailer(config.smtp, config.isProduction);
  if (!mailer.enabled) throw new Error('SMTP is not configured.');
  await mailer.verify();
  console.log('SMTP connection and authentication verified. No email was sent.');
} catch (error) {
  const code = /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : 'CONFIGURATION_OR_CONNECTION_ERROR';
  console.error(`SMTP verification failed (${code}). Check APP_BASE_URL and SMTP settings in the server environment.`);
  process.exitCode = 1;
}
