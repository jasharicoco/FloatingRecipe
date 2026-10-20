import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createRecipeStore, RecipeValidationError } from '../lib/database.js';
import { ImageValidationError } from '../lib/images.js';
import { imageDataUrl, jpeg, replacementDataUrl, replacementJpeg } from './helpers/recipe-image.js';

const migrationsPath = fileURLToPath(new URL('../migrations', import.meta.url));

function temporaryStore(t) {
  const directory = mkdtempSync(join(tmpdir(), 'floating-recipe-'));
  const store = createRecipeStore(join(directory, 'test.sqlite'), migrationsPath);
  t.after(() => {
    store.close();
    rmSync(directory, { recursive: true, force: true });
  });
  return store;
}

function owner(store, email = 'test@example.com') {
  return store.createUser({ name: 'Test User', email, passwordHash: 'test-hash' });
}

test('creates, retrieves, and preserves recipe text exactly', (t) => {
  const store = temporaryStore(t);
  const user = owner(store);
  const content = '2 eggs\n\n  Mix gently.  \nServe immediately.';
  const created = store.create({ title: '  Pancakes  ', content, color: 'butter' }, user.id);

  assert.equal(created.title, 'Pancakes');
  assert.equal(created.content, content);
  assert.equal(created.color, 'butter');
  assert.equal(store.get(created.id, user.id).content, content);
  assert.equal(store.list(user.id).length, 1);
});

test('updates a recipe without changing its creation date', (t) => {
  const store = temporaryStore(t);
  const user = owner(store);
  const created = store.create({ title: 'Soup', content: 'Tomato', color: 'blush' }, user.id);
  const updated = store.update(created.id, { title: 'Tomato soup', content: 'Tomato\nOnion', color: 'sage' }, user.id);

  assert.equal(updated.title, 'Tomato soup');
  assert.equal(updated.content, 'Tomato\nOnion');
  assert.equal(updated.color, 'sage');
  assert.equal(updated.createdAt, created.createdAt);
});

test('removes recipes and returns null for unknown IDs', (t) => {
  const store = temporaryStore(t);
  const user = owner(store);
  const created = store.create({ title: 'Pie', content: '', color: 'sky' }, user.id);

  assert.equal(store.remove(created.id, user.id), true);
  assert.equal(store.get(created.id, user.id), null);
  assert.equal(store.remove('missing', user.id), false);
});

test('rejects empty titles and unknown colors', (t) => {
  const store = temporaryStore(t);
  const user = owner(store);

  assert.throws(
    () => store.create({ title: '   ', content: '', color: 'sky' }, user.id),
    RecipeValidationError,
  );
  assert.throws(
    () => store.create({ title: 'Soup', content: '', color: 'neon' }, user.id),
    RecipeValidationError,
  );
});

test('isolates recipes between accounts', (t) => {
  const store = temporaryStore(t);
  const first = owner(store, 'first@example.com');
  const second = owner(store, 'second@example.com');
  const recipe = store.create({ title: 'Private recipe', content: 'Mine only', color: 'lilac' }, first.id);

  assert.equal(store.list(first.id).length, 1);
  assert.equal(store.list(second.id).length, 0);
  assert.equal(store.get(recipe.id, second.id), null);
  assert.equal(store.update(recipe.id, { title: 'Hijacked', content: '', color: 'sky' }, second.id), null);
  assert.equal(store.remove(recipe.id, second.id), false);
  assert.equal(store.get(recipe.id, first.id).title, 'Private recipe');
});

test('refreshes an existing session', (t) => {
  const store = temporaryStore(t);
  const user = owner(store);
  const tokenHash = 'session-token-hash';
  store.createSession(tokenHash, user.id, '2026-01-02T00:00:00.000Z');

  assert.equal(store.refreshSession(tokenHash, '2027-01-01T00:00:00.000Z'), true);
  assert.equal(store.getUserBySession(tokenHash, '2026-12-31T00:00:00.000Z').id, user.id);
  assert.equal(store.refreshSession('missing', '2027-01-01T00:00:00.000Z'), false);
});

test('password reset consumes one link, revokes all owner sessions, and preserves other users and recipes', (t) => {
  const store = temporaryStore(t);
  const user = owner(store);
  const other = owner(store, 'other@example.test');
  const recipe = store.create({ title: 'Keep this recipe', content: 'Unchanged', color: 'sage', image: imageDataUrl }, user.id);
  store.createSession('first-session', user.id, '2099-01-01T00:00:00.000Z');
  store.createSession('second-session', user.id, '2099-01-01T00:00:00.000Z');
  store.createSession('other-session', other.id, '2099-01-01T00:00:00.000Z');
  store.createPasswordReset('old-link-hash', user.id, '2099-01-01T00:00:00.000Z');
  store.createPasswordReset('new-link-hash', user.id, '2099-01-01T00:00:00.000Z');
  assert.equal(store.resetPassword('old-link-hash', 'unexpected'), false);
  assert.equal(store.resetPassword('new-link-hash', 'new-password-hash'), true);
  assert.equal(store.resetPassword('new-link-hash', 'reused'), false);
  assert.equal(store.findUserForLogin(user.email).passwordHash, 'new-password-hash');
  assert.equal(store.findUserForLogin(other.email).passwordHash, 'test-hash');
  assert.equal(store.getUserBySession('first-session'), null);
  assert.equal(store.getUserBySession('second-session'), null);
  assert.equal(store.getUserBySession('other-session').id, other.id);
  assert.deepEqual(store.get(recipe.id, user.id), recipe);
  assert.deepEqual(Buffer.from(store.getImage(recipe.id, user.id).data), jpeg);
});

test('expired reset links cannot change the password or end sessions', (t) => {
  const store = temporaryStore(t);
  const user = owner(store);
  const expiry = '2098-01-01T00:00:00.000Z';
  store.createSession('keep-session', user.id, '2099-01-01T00:00:00.000Z');
  store.createPasswordReset('expired-link', user.id, expiry);
  assert.equal(store.getPasswordReset('expired-link', expiry), null);
  assert.equal(store.resetPassword('expired-link', 'unexpected', expiry), false);
  assert.equal(store.findUserForLogin(user.email).passwordHash, 'test-hash');
  assert.equal(store.getUserBySession('keep-session').id, user.id);
});

test('concurrent consumers cannot use the same reset link twice across database connections', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'floating-recipe-reset-'));
  const path = join(directory, 'test.sqlite');
  const first = createRecipeStore(path, migrationsPath);
  const second = createRecipeStore(path, migrationsPath);
  t.after(() => { first.close(); second.close(); rmSync(directory, { recursive: true, force: true }); });
  const user = owner(first);
  first.createPasswordReset('shared-token-hash', user.id, '2099-01-01T00:00:00.000Z');
  assert.ok(first.getPasswordReset('shared-token-hash'));
  assert.ok(second.getPasswordReset('shared-token-hash'));
  assert.equal(second.resetPassword('shared-token-hash', 'winning-hash'), true);
  assert.equal(first.resetPassword('shared-token-hash', 'losing-hash'), false);
  assert.equal(first.findUserForLogin(user.email).passwordHash, 'winning-hash');
});

test('adds, preserves, replaces, and removes one image on an existing recipe', (t) => {
  const store = temporaryStore(t);
  const user = owner(store);
  const input = { title: 'Old recipe', content: '2 eggs\n\nMix.', color: 'sage' };
  const original = store.create(input, user.id);
  assert.equal(original.imageUrl, null);

  const withImage = store.update(original.id, { ...input, image: imageDataUrl }, user.id);
  assert.deepEqual(Buffer.from(store.getImage(original.id, user.id).data), jpeg);
  assert.equal(withImage.createdAt, original.createdAt);
  assert.equal(withImage.content, original.content);
  assert.match(withImage.imageUrl, new RegExp(`^/api/recipes/${original.id}/image\\?v=`));
  assert.equal(store.list(user.id)[0].imageUrl, withImage.imageUrl);
  assert.equal(JSON.stringify(store.list(user.id)).includes('base64'), false);

  const textEdit = store.update(original.id, { ...input, content: 'Updated text' }, user.id);
  assert.equal(textEdit.imageUrl, withImage.imageUrl);
  const replaced = store.update(original.id, { ...input, image: replacementDataUrl }, user.id);
  assert.notEqual(replaced.imageUrl, withImage.imageUrl);
  assert.deepEqual(Buffer.from(store.getImage(original.id, user.id).data), replacementJpeg);
  assert.throws(() => store.update(original.id, { ...input, title: 'Invalid edit', image: 'bad' }, user.id), ImageValidationError);
  assert.deepEqual(store.get(original.id, user.id), replaced);

  const removed = store.update(original.id, { ...input, image: null }, user.id);
  assert.equal(removed.imageUrl, null);
  assert.equal(removed.content, original.content);
  assert.equal(store.getImage(original.id, user.id), null);
});

test('image ownership follows recipe ownership and deleting a recipe deletes its image', (t) => {
  const store = temporaryStore(t);
  const first = owner(store, 'first@example.com');
  const second = owner(store, 'second@example.com');
  const input = { title: 'Private recipe', content: '', color: 'lilac', image: imageDataUrl };
  const recipe = store.create(input, first.id);
  assert.equal(store.getImage(recipe.id, second.id), null);
  assert.equal(store.update(recipe.id, { ...input, image: null }, second.id), null);
  assert.ok(store.getImage(recipe.id, first.id));
  store.remove(recipe.id, first.id);
  assert.equal(store.getImage(recipe.id, first.id), null);
});

test('image migration preserves pre-existing recipes, accounts, and sessions across restarts', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'floating-recipe-upgrade-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const databasePath = join(directory, 'existing.sqlite');
  const oldDatabase = new DatabaseSync(databasePath);
  const timestamp = '2026-10-19T00:00:00.000Z';
  oldDatabase.exec('PRAGMA foreign_keys = ON; CREATE TABLE schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  for (const name of readdirSync(migrationsPath).filter((name) => name < '004')) {
    oldDatabase.exec(readFileSync(join(migrationsPath, name), 'utf8'));
    oldDatabase.prepare('INSERT INTO schema_migrations VALUES (?, ?)').run(name, timestamp);
  }
  const user = { id: 'existing-user', name: 'Test User', email: 'test@example.com', createdAt: timestamp };
  const original = {
    id: 'existing-recipe', title: 'Existing in production', content: '  Åäö\n\nKeep everything.  ',
    color: 'apricot', imageUrl: null, createdAt: timestamp, updatedAt: timestamp,
  };
  oldDatabase.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)')
    .run(user.id, user.name, user.email, 'existing-password-hash', timestamp);
  oldDatabase.prepare('INSERT INTO recipes VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(original.id, original.title, original.content, original.color, timestamp, timestamp, user.id);
  oldDatabase.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)')
    .run('existing-session', user.id, '2099-01-01T00:00:00.000Z', timestamp);
  oldDatabase.close();

  let store = createRecipeStore(databasePath, migrationsPath);
  try {
    assert.deepEqual(store.get(original.id, user.id), original);
    assert.deepEqual(store.getUser(user.id), user);
    assert.equal(store.getUserBySession('existing-session').id, user.id);
    store.update(original.id, { ...original, image: imageDataUrl }, user.id);
  } finally {
    store.close();
  }
  store = createRecipeStore(databasePath, migrationsPath);
  try {
    assert.deepEqual(Buffer.from(store.getImage(original.id, user.id).data), jpeg);
    assert.equal(store.get(original.id, user.id).content, original.content);
    assert.equal(store.get(original.id, user.id).createdAt, original.createdAt);
    store.update(original.id, { ...original, image: replacementDataUrl }, user.id);
  } finally {
    store.close();
  }
  const database = new DatabaseSync(databasePath);
  try {
    assert.equal(database.prepare('SELECT count(*) AS count FROM recipe_images').get().count, 1);
    assert.equal(database.prepare("SELECT count(*) AS count FROM schema_migrations WHERE name = '004_add_recipe_images.sql'").get().count, 1);
    assert.equal(database.prepare('PRAGMA foreign_key_check').all().length, 0);
  } finally {
    database.close();
  }
});
