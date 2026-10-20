import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

export async function startTestServer(t, environment = {}) {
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
  const origin = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'test', HOST: '127.0.0.1', PORT: String(port),
      RECIPE_DB_PATH: join(directory, 'test.sqlite'), APP_BASE_URL: origin,
      SMTP_HOST: '', SMTP_PORT: '587', SMTP_SECURE: 'false', SMTP_FROM: '', SMTP_USER: '', SMTP_PASS: '',
      ...environment,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stderr.on('data', (chunk) => { output = (output + chunk).slice(-8192); });
  await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => reject(new Error(`Test server exited (${code}): ${output}`)));
    child.stdout.on('data', (chunk) => {
      if (String(chunk).includes('Recipe collection available')) resolve();
    });
  });
  return {
    origin,
    databasePath: join(directory, 'test.sqlite'),
    output: () => output,
    api(path, cookie = '', options = {}) {
      return fetch(`${origin}${path}`, {
        ...options, headers: { 'Content-Type': 'application/json', Cookie: cookie, ...options.headers },
      });
    },
  };
}
