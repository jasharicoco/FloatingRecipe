import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { imageDataUrl, jpeg } from './helpers/recipe-image.js';

const root = fileURLToPath(new URL('..', import.meta.url));

test('recipe image API preserves existing recipes and enforces private image access', { timeout: 15_000 }, async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'floating-recipe-http-'));
  let child;
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill('SIGTERM');
      await exited;
    }
    rmSync(directory, { recursive: true, force: true });
  });
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise((resolve) => reservation.close(resolve));
  child = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: {
      ...process.env, NODE_ENV: 'test', HOST: '127.0.0.1', PORT: String(port),
      RECIPE_DB_PATH: join(directory, 'test.sqlite'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stderr.on('data', (chunk) => { output += chunk; });
  await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => reject(new Error(`Test server exited (${code}): ${output}`)));
    child.stdout.on('data', (chunk) => {
      if (String(chunk).includes('Recipe collection available')) resolve();
    });
  });
  const api = (path, cookie = '', options = {}) => fetch(`http://127.0.0.1:${port}${path}`, {
    ...options, headers: { 'Content-Type': 'application/json', Cookie: cookie, ...options.headers },
  });
  async function register(email) {
    const response = await api('/api/auth/register', '', {
      method: 'POST', body: JSON.stringify({ name: 'Image test', email, password: 'A-test-password-123!' }),
    });
    assert.equal(response.status, 201);
    return response.headers.get('set-cookie').split(';')[0];
  }
  const page = await (await api('/')).text();
  const manifest = await (await api('/site.webmanifest')).json();
  const iconPaths = [
    ...[...page.matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)" href="([^"]+)"/g)].map((match) => match[1]),
    ...manifest.icons.map((icon) => icon.src),
  ];
  assert.equal(iconPaths.length, 7);
  // Chrome refuses to install the app when display is "browser".
  assert.equal(manifest.display, 'standalone');
  for (const path of iconPaths) {
    const asset = await api(path);
    assert.equal(asset.status, 200, path);
    assert.match(asset.headers.get('content-type'), /^(image\/|application\/manifest\+json)/, path);
  }
  const ownerCookie = await register('owner@example.test');
  const otherCookie = await register('other@example.test');
  const input = { title: 'Existing recipe', content: '  Åäö\n\nPreserve this recipe.  ', color: 'butter' };
  let response = await api('/api/recipes', ownerCookie, { method: 'POST', body: JSON.stringify(input) });
  assert.equal(response.status, 201);
  const original = await response.json();
  assert.equal(original.imageUrl, null);
  const path = `/api/recipes/${original.id}`;

  // Larger than the old 100 KB JSON limit, with valid bounded JPEG segments.
  const comment = Buffer.concat([Buffer.from([0xff, 0xfe, 0xea, 0x62]), Buffer.alloc(60_000, 65)]);
  const largeJpeg = Buffer.concat([jpeg.subarray(0, 2), comment, comment, jpeg.subarray(2)]);
  response = await api(path, ownerCookie, {
    method: 'PUT', body: JSON.stringify({ ...input, image: `data:image/jpeg;base64,${largeJpeg.toString('base64')}` }),
  });
  assert.equal(response.status, 200);
  const updated = await response.json();
  assert.equal(updated.id, original.id);
  assert.equal(updated.content, original.content);
  assert.equal(updated.createdAt, original.createdAt);

  response = await api(updated.imageUrl, ownerCookie);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.match(response.headers.get('cache-control'), /private/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), largeJpeg);
  const etag = response.headers.get('etag');
  assert.equal((await api(updated.imageUrl, ownerCookie, { headers: { 'If-None-Match': etag } })).status, 304);
  assert.equal((await api(updated.imageUrl, ownerCookie, { method: 'HEAD' })).status, 200);
  assert.equal((await api(updated.imageUrl)).status, 401);
  assert.equal((await api(updated.imageUrl, otherCookie, { headers: { 'If-None-Match': etag } })).status, 404);
  assert.equal((await api(path, otherCookie, { method: 'PUT', body: JSON.stringify({ ...input, image: null }) })).status, 404);

  response = await api(path, ownerCookie, { method: 'PUT', body: JSON.stringify({ ...input, title: 'Text edit only' }) });
  assert.equal((await response.json()).imageUrl, updated.imageUrl);
  response = await api(path, ownerCookie, { method: 'PUT', body: JSON.stringify({ ...input, image: 'invalid' }) });
  assert.equal(response.status, 400);
  response = await api(path, ownerCookie, { method: 'PUT', body: JSON.stringify({ ...input, image: imageDataUrl }) });
  assert.equal(response.status, 200);
  assert.notEqual((await response.json()).imageUrl, updated.imageUrl);
  response = await api(path, ownerCookie, { method: 'PUT', body: JSON.stringify({ ...input, image: null }) });
  assert.equal((await response.json()).imageUrl, null);
  assert.equal((await api(updated.imageUrl, ownerCookie)).status, 404);

  response = await api(path, ownerCookie, { method: 'PUT', body: JSON.stringify({ ...input, image: imageDataUrl }) });
  const restored = await response.json();
  assert.equal((await api(path, ownerCookie, { method: 'DELETE' })).status, 204);
  assert.equal((await api(restored.imageUrl, ownerCookie)).status, 404);
});
