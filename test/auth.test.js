import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AuthValidationError,
  createSessionToken,
  hashPassword,
  hashSessionToken,
  validateRegistration,
  validatePasswordResetRequest,
  validatePasswordReset,
  hashPasswordResetToken,
  verifyPassword,
} from '../lib/auth.js';

test('hashes and verifies passwords without storing plaintext', async () => {
  const password = 'a long password';
  const hash = await hashPassword(password);

  assert.equal(hash.includes(password), false);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword('wrong password', hash), false);
});

test('validates reset requests and requires a matching new password and a random-token shape', () => {
  assert.equal(validatePasswordResetRequest({ email: '  ADA@Example.COM ' }), 'ada@example.com');
  assert.throws(() => validatePasswordResetRequest({ email: 'not-an-address' }), AuthValidationError);
  const token = createSessionToken();
  assert.deepEqual(validatePasswordReset({ token, password: 'new-password', confirmPassword: 'new-password' }),
    { token, password: 'new-password' });
  assert.throws(() => validatePasswordReset({ token: 'bad', password: 'new-password', confirmPassword: 'new-password' }), AuthValidationError);
  assert.throws(() => validatePasswordReset({ token, password: 'short', confirmPassword: 'short' }), AuthValidationError);
  assert.throws(() => validatePasswordReset({ token, password: 'new-password', confirmPassword: 'different' }), /matchar inte/);
  assert.equal(hashPasswordResetToken(token).length, 64);
  assert.notEqual(hashPasswordResetToken(token), hashSessionToken(token));
});

test('normalizes registration data and requires a stronger password', () => {
  const registration = validateRegistration({
    name: '  Ada  ',
    email: '  ADA@Example.COM ',
    password: 'abcdefgh',
  });

  assert.deepEqual(registration, { name: 'Ada', email: 'ada@example.com', password: 'abcdefgh' });
  assert.throws(
    () => validateRegistration({ name: 'Ada', email: 'ada@example.com', password: 'short' }),
    AuthValidationError,
  );
});

test('creates random session tokens and hashes them one-way', () => {
  const first = createSessionToken();
  const second = createSessionToken();

  assert.notEqual(first, second);
  assert.equal(hashSessionToken(first).length, 64);
  assert.notEqual(hashSessionToken(first), first);
});
