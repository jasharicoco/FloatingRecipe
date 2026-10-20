import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../lib/config.js';

const defaults = {
  NODE_ENV: 'test', HOST: '127.0.0.1', PORT: '5171', RECIPE_DB_PATH: ':memory:',
  SESSION_DAYS: '400', MAX_ACCOUNTS: '250', MAX_RECIPES_PER_ACCOUNT: '500', APP_BASE_URL: '',
  SMTP_HOST: '', SMTP_PORT: '', SMTP_SECURE: '', SMTP_FROM: '', SMTP_USER: '', SMTP_PASS: '',
};

function config(t, values = {}) {
  const previous = Object.fromEntries(Object.keys(defaults).map((key) => [key, process.env[key]]));
  Object.assign(process.env, defaults, values);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  return () => loadConfig(process.cwd());
}

test('SMTP is optional and development reset links use the configured local port', (t) => {
  const read = config(t, { PORT: '5183' });
  assert.equal(read().appBaseUrl, 'http://localhost:5183');
  assert.equal(read().smtp.host, '');
  process.env.NODE_ENV = 'production';
  assert.equal(read().smtp.host, '');
});

test('production reset links require a trusted HTTPS origin and valid SMTP settings', (t) => {
  const read = config(t, {
    NODE_ENV: 'production', SMTP_HOST: 'smtp.example.test', SMTP_FROM: 'Recipes <no-reply@example.test>',
  });
  assert.throws(read, /APP_BASE_URL is required/);
  for (const value of ['http://recipes.example.test', 'https://user:secret@recipes.example.test',
    'https://recipes.example.test/other', 'https://recipes.example.test?token=secret', 'https://recipes.example.test#token']) {
    process.env.APP_BASE_URL = value;
    assert.throws(read, /APP_BASE_URL must/);
  }
  process.env.APP_BASE_URL = 'https://recipes.example.test';
  assert.equal(read().appBaseUrl, 'https://recipes.example.test');
  assert.equal(read().smtp.port, 587);
  process.env.SMTP_SECURE = 'true';
  assert.equal(read().smtp.port, 465);
  assert.equal(read().smtp.secure, true);
  process.env.SMTP_SECURE = 'invalid';
  assert.throws(read, /SMTP_SECURE/);
});

test('partial credentials and injected sender headers are rejected', (t) => {
  const read = config(t, { SMTP_HOST: 'smtp.example.test' });
  assert.throws(read, /SMTP_HOST and SMTP_FROM/);
  process.env.SMTP_FROM = 'no-reply@example.test';
  process.env.SMTP_USER = 'test-user';
  assert.throws(read, /SMTP_USER and SMTP_PASS/);
  process.env.SMTP_PASS = 'test-password';
  assert.equal(read().smtp.user, 'test-user');
  process.env.SMTP_FROM = 'no-reply@example.test\r\nBcc: other@example.test';
  assert.throws(read, /single-line/);
});
