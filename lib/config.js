import { loadEnvFile } from 'node:process';
import { isAbsolute, join, resolve } from 'node:path';

let environmentLoaded = false;

function loadLocalEnvironment() {
  if (environmentLoaded) return;
  environmentLoaded = true;

  try {
    loadEnvFile(resolve(process.cwd(), '.env'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function integerSetting(name, fallback, minimum, maximum) {
  const rawValue = process.env[name];
  if (rawValue === undefined || rawValue === '') return fallback;
  if (!/^\d+$/.test(rawValue)) throw new Error(`${name} must be an integer.`);

  const value = Number(rawValue);
  if (value < minimum || value > maximum) {
    throw new Error(`${name} must be between ${minimum} and ${maximum}.`);
  }
  return value;
}

export function loadConfig(rootDirectory) {
  loadLocalEnvironment();

  const environment = process.env.NODE_ENV || 'development';
  if (!['development', 'production', 'test'].includes(environment)) {
    throw new Error('NODE_ENV must be development, production, or test.');
  }

  const host = process.env.HOST?.trim() || '127.0.0.1';
  if (/\s|:\/\//.test(host)) throw new Error('HOST must be a hostname or IP address.');

  const configuredDatabasePath = process.env.RECIPE_DB_PATH || join('data', 'recipes.sqlite');
  const databasePath = isAbsolute(configuredDatabasePath)
    ? configuredDatabasePath
    : resolve(rootDirectory, configuredDatabasePath);
  const sessionDays = integerSetting('SESSION_DAYS', 400, 1, 400);
  const port = integerSetting('PORT', 5171, 1, 65_535);
  const smtpHost = process.env.SMTP_HOST?.trim() || '';
  const smtpFrom = process.env.SMTP_FROM?.trim() || '';
  const smtpUser = process.env.SMTP_USER || '';
  const smtpPass = process.env.SMTP_PASS || '';
  const smtpSecure = process.env.SMTP_SECURE || 'false';
  if (!['true', 'false'].includes(smtpSecure)) throw new Error('SMTP_SECURE must be true or false.');
  if ((smtpHost || smtpFrom || smtpUser || smtpPass) && (!smtpHost || !smtpFrom)) {
    throw new Error('Set both SMTP_HOST and SMTP_FROM to enable password reset email.');
  }
  if (Boolean(smtpUser) !== Boolean(smtpPass)) {
    throw new Error('Set both SMTP_USER and SMTP_PASS, or leave both empty for a local relay.');
  }
  if (/[\r\n]/.test(smtpHost + smtpFrom)) throw new Error('SMTP_HOST and SMTP_FROM must be single-line values.');
  if (smtpHost && environment === 'production' && !process.env.APP_BASE_URL) {
    throw new Error('APP_BASE_URL is required for password reset email in production.');
  }
  const appBaseUrl = new URL(process.env.APP_BASE_URL || `http://localhost:${port}`);
  if (!['http:', 'https:'].includes(appBaseUrl.protocol)
    || appBaseUrl.username || appBaseUrl.password || appBaseUrl.pathname !== '/'
    || appBaseUrl.search || appBaseUrl.hash
    || (environment === 'production' && (smtpHost || process.env.APP_BASE_URL) && appBaseUrl.protocol !== 'https:')) {
    throw new Error('APP_BASE_URL must be an origin without credentials, a path, query, or fragment; use HTTPS in production.');
  }

  return Object.freeze({
    databasePath,
    environment,
    host,
    isProduction: environment === 'production',
    appBaseUrl: appBaseUrl.origin,
    smtp: Object.freeze({
      host: smtpHost,
      from: smtpFrom,
      port: integerSetting('SMTP_PORT', smtpSecure === 'true' ? 465 : 587, 1, 65_535),
      secure: smtpSecure === 'true',
      user: smtpUser,
      pass: smtpPass,
    }),
    maxAccounts: integerSetting('MAX_ACCOUNTS', 250, 1, 100_000),
    maxRecipesPerAccount: integerSetting('MAX_RECIPES_PER_ACCOUNT', 500, 1, 10_000),
    port,
    sessionLifetimeSeconds: sessionDays * 24 * 60 * 60,
  });
}
