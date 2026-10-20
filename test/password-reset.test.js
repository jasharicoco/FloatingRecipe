import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { hashPasswordResetToken, verifyPassword } from '../lib/auth.js';
import { createMailer } from '../lib/mailer.js';
import { startTestServer } from './helpers/http-server.js';
import { startSmtpServer, messageText } from './helpers/smtp-server.js';

async function mailApp(t, smtpOptions) {
  const smtp = await startSmtpServer(t, smtpOptions);
  const app = await startTestServer(t, {
    APP_BASE_URL: 'https://recipes.example.test',
    SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtp.port), SMTP_FROM: 'Recipes <no-reply@example.test>',
  });
  return { ...app, smtp };
}

async function register(api, email) {
  const response = await api('/api/auth/register', '', {
    method: 'POST', body: JSON.stringify({ name: 'Reset test', email, password: 'old-password-123' }),
  });
  assert.equal(response.status, 201);
  return response.headers.get('set-cookie').split(';')[0];
}

const post = (input) => ({ method: 'POST', body: JSON.stringify(input) });

test('email reset works end to end, trusts only APP_BASE_URL, consumes the link once, and revokes sessions', { timeout: 15_000 }, async (t) => {
  const { api, smtp, databasePath, output } = await mailApp(t);
  const ownerCookie = await register(api, 'owner@example.test');
  const otherCookie = await register(api, 'other@example.test');
  let response = await api('/api/auth/forgot-password', '', {
    ...post({ email: ' OWNER@Example.test ' }), headers: { Host: 'untrusted.example.test' },
  });
  assert.equal(response.status, 200);
  const knownResult = await response.json();
  response = await api('/api/auth/forgot-password', '', post({ email: 'unknown@example.test' }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), knownResult);
  assert.deepEqual(Object.keys(knownResult), ['message']);
  const message = messageText(await smtp.message());
  const link = new URL(message.match(/https:\/\/recipes\.example\.test\/reset-password#token=[A-Za-z0-9_-]+/)[0]);
  assert.equal(link.origin, 'https://recipes.example.test');
  const token = new URLSearchParams(link.hash.slice(1)).get('token');
  const database = new DatabaseSync(databasePath);
  t.after(() => database.close());
  const reset = database.prepare('SELECT * FROM password_reset_tokens').get();
  assert.equal(reset.token_hash, hashPasswordResetToken(token));
  assert.equal(reset.token_hash.includes(token), false);
  assert.ok(new Date(reset.expires_at).getTime() > Date.now() + 29 * 60_000);
  assert.ok(new Date(reset.expires_at).getTime() <= Date.now() + 30 * 60_000);
  assert.equal((await api('/reset-password')).status, 200);
  assert.equal((await api('/api/session', ownerCookie)).status, 200);
  response = await api('/api/auth/reset-password', '', post({ token, password: 'new-password-123', confirmPassword: 'different' }));
  assert.equal(response.status, 400);
  response = await api('/api/auth/reset-password', '', post({ token, password: 'new-password-123', confirmPassword: 'new-password-123' }));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await api('/api/session', ownerCookie)).status, 401);
  assert.equal((await api('/api/session', otherCookie)).status, 200);
  response = await api('/api/auth/login', '', post({ email: 'owner@example.test', password: 'old-password-123' }));
  assert.equal(response.status, 401);
  response = await api('/api/auth/login', '', post({ email: 'owner@example.test', password: 'new-password-123' }));
  assert.equal(response.status, 200);
  response = await api('/api/auth/reset-password', '', post({ token, password: 'third-password-123', confirmPassword: 'third-password-123' }));
  assert.equal(response.status, 400);
  assert.equal(smtp.messages.length, 1);
  assert.equal(output().includes(token), false);
  const user = database.prepare('SELECT password_hash FROM users WHERE email = ?').get('owner@example.test');
  assert.equal(await verifyPassword('new-password-123', user.password_hash), true);
});

test('replacement links invalidate older links; expired links and forged origins are rejected', { timeout: 15_000 }, async (t) => {
  const { api, smtp, databasePath } = await mailApp(t);
  const cookie = await register(api, 'owner@example.test');
  const getToken = (message) => messageText(message).match(/#token=([A-Za-z0-9_-]{43})/)[1];
  let response = await api('/api/auth/forgot-password', '', post({ email: 'owner@example.test' }));
  assert.equal(response.status, 200);
  const oldToken = getToken(await smtp.message());
  response = await api('/api/auth/forgot-password', '', post({ email: 'owner@example.test' }));
  assert.equal(response.status, 200);
  const token = getToken(await smtp.message(1));
  const reset = (value) => post({ token: value, password: 'new-password-123', confirmPassword: 'new-password-123' });
  assert.equal((await api('/api/auth/reset-password', '', reset(oldToken))).status, 400);
  assert.equal((await api('/api/auth/reset-password', '', { ...reset(token), headers: { Origin: 'https://evil.example.test' } })).status, 400);
  const database = new DatabaseSync(databasePath);
  t.after(() => database.close());
  database.prepare('UPDATE password_reset_tokens SET expires_at = ?').run('2000-01-01T00:00:00.000Z');
  assert.equal((await api('/api/auth/reset-password', '', reset(token))).status, 400);
  assert.equal((await api('/api/session', cookie)).status, 200);
});

test('reset request and attempt limits apply to unknown addresses and invalid tokens too', { timeout: 15_000 }, async (t) => {
  const { api } = await mailApp(t);
  for (let attempt = 0; attempt < 5; attempt++) {
    assert.equal((await api('/api/auth/forgot-password', '', post({ email: 'unknown@example.test' }))).status, 200);
  }
  assert.equal((await api('/api/auth/forgot-password', '', post({ email: 'unknown@example.test' }))).status, 429);
  for (let attempt = 0; attempt < 10; attempt++) {
    assert.equal((await api('/api/auth/reset-password', '', post({ token: 'invalid' }))).status, 400);
  }
  assert.equal((await api('/api/auth/reset-password', '', post({ token: 'invalid' }))).status, 429);
});

test('disabled SMTP is reported honestly and failed delivery never exposes a token or changes a password', { timeout: 15_000 }, async (t) => {
  const disabled = await startTestServer(t);
  let response = await disabled.api('/api/auth/forgot-password', '', post({ email: 'unknown@example.test' }));
  assert.equal(response.status, 503);
  assert.match((await response.json()).message, /inte aktiverad/);
  const { api, databasePath, output } = await mailApp(t, { rejectRecipients: true });
  const cookie = await register(api, 'owner@example.test');
  response = await api('/api/auth/forgot-password', '', post({ email: 'owner@example.test' }));
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(await response.json()), ['message']);
  for (let attempt = 0; attempt < 100 && !output().includes('delivery failed'); attempt++) await delay(10);
  assert.match(output(), /delivery failed/);
  const database = new DatabaseSync(databasePath);
  t.after(() => database.close());
  assert.equal(database.prepare('SELECT count(*) AS count FROM password_reset_tokens').get().count, 0);
  assert.equal((await api('/api/session', cookie)).status, 200);
});

test('SMTP transport can verify a connection without sending an email', async (t) => {
  const smtp = await startSmtpServer(t);
  const mailer = createMailer({ host: '127.0.0.1', port: smtp.port, secure: false, from: 'no-reply@example.test' });
  assert.equal(await mailer.verify(), true);
  assert.equal(smtp.messages.length, 0);
  assert.equal(createMailer({ host: '' }).enabled, false);
});

test('per-address throttling keeps the latest link valid and returns the same generic response', { timeout: 15_000 }, async (t) => {
  const { api, smtp, databasePath } = await mailApp(t);
  await register(api, 'owner@example.test');
  let result;
  let latestToken;
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await api('/api/auth/forgot-password', '', post({ email: 'owner@example.test' }));
    assert.equal(response.status, 200);
    result = await response.json();
    latestToken = messageText(await smtp.message(attempt)).match(/#token=([A-Za-z0-9_-]{43})/)[1];
  }
  const response = await api('/api/auth/forgot-password', '', post({ email: 'owner@example.test' }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), result);
  assert.equal(smtp.messages.length, 3);
  const database = new DatabaseSync(databasePath);
  t.after(() => database.close());
  assert.equal(database.prepare('SELECT token_hash FROM password_reset_tokens').get().token_hash,
    hashPasswordResetToken(latestToken));
});
