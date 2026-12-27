import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AuthValidationError,
  createSessionToken,
  hashPassword,
  hashSessionToken,
  hashPasswordResetToken,
  PASSWORD_RESET_LIFETIME_SECONDS,
  validateLogin,
  validateRegistration,
  validatePasswordResetRequest,
  validatePasswordReset,
  verifyPassword,
} from './lib/auth.js';
import {
  createRecipeStore,
  RecipeValidationError,
  UserAlreadyExistsError,
} from './lib/database.js';
import { loadConfig } from './lib/config.js';
import { FixedWindowRateLimiter, RateLimitError } from './lib/rate-limit.js';
import { ImageValidationError } from './lib/images.js';
import { createMailer } from './lib/mailer.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const config = loadConfig(root);
const publicDirectory = join(root, 'public');
const store = createRecipeStore(config.databasePath, join(root, 'migrations'));
const mailer = createMailer(config.smtp, config.isProduction);
const sessionCookieName = 'recipe_session';
const registrationLimiter = new FixedWindowRateLimiter({ maximum: 5, windowMs: 60 * 60 * 1000 });
const loginAddressLimiter = new FixedWindowRateLimiter({ maximum: 30, windowMs: 15 * 60 * 1000 });
const loginAccountLimiter = new FixedWindowRateLimiter({ maximum: 10, windowMs: 15 * 60 * 1000 });
const recipeWriteLimiter = new FixedWindowRateLimiter({ maximum: 120, windowMs: 15 * 60 * 1000 });
const resetRequestLimiter = new FixedWindowRateLimiter({ maximum: 5, windowMs: 15 * 60 * 1000 });
const resetEmailLimiter = new FixedWindowRateLimiter({ maximum: 3, windowMs: 30 * 60 * 1000 });
const resetAttemptLimiter = new FixedWindowRateLimiter({ maximum: 10, windowMs: 15 * 60 * 1000 });
const resetRequestMessage = 'Om adressen är kopplad till ett konto får du ett mejl med en återställningslänk. Kontrollera även skräpposten.';

store.deleteExpiredSessions();

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function sendJson(response, status, body, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  response.end(JSON.stringify(body));
}

function parseCookies(request) {
  const cookies = new Map();
  for (const part of (request.headers.cookie || '').split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    cookies.set(part.slice(0, separator).trim(), part.slice(separator + 1).trim());
  }
  return cookies;
}

function clientAddress(request) {
  const proxyAddress = config.isProduction ? request.headers['x-real-ip'] : null;
  if (typeof proxyAddress === 'string' && proxyAddress.length <= 64) return proxyAddress;
  return request.socket.remoteAddress || 'unknown';
}

function sessionCookie(value, maxAge = config.sessionLifetimeSeconds) {
  const secure = config.isProduction ? '; Secure' : '';
  return `${sessionCookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function requestSession(request) {
  const token = parseCookies(request).get(sessionCookieName);
  if (!token) return null;
  const tokenHash = hashSessionToken(token);
  const user = store.getUserBySession(tokenHash);
  return user ? { token, tokenHash, user } : null;
}

function requestUser(request) {
  return requestSession(request)?.user || null;
}

function sessionExpiresAt() {
  return new Date(Date.now() + config.sessionLifetimeSeconds * 1000).toISOString();
}

function assertSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return;
  try {
    if (new URL(origin).host !== request.headers.host) throw new Error();
  } catch {
    throw new AuthValidationError('Förfrågan kunde inte verifieras.');
  }
}

function startSession(response, user, status = 200) {
  const token = createSessionToken();
  store.createSession(hashSessionToken(token), user.id, sessionExpiresAt());
  sendJson(response, status, { user }, { 'Set-Cookie': sessionCookie(token) });
}

async function readJson(request, maximumBytes = 100_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maximumBytes) throw new RecipeValidationError('Förfrågan är för stor.');
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RecipeValidationError('Ogiltig JSON.');
  }
}

async function handleAuth(request, response, url) {
  if (!url.pathname.startsWith('/api/auth/') && url.pathname !== '/api/session') return false;

  if (request.method === 'GET' && url.pathname === '/api/session') {
    const session = requestSession(request);
    if (!session) {
      sendJson(response, 401, { message: 'Du är inte inloggad.' });
      return true;
    }
    store.refreshSession(session.tokenHash, sessionExpiresAt());
    sendJson(
      response,
      200,
      { user: session.user },
      { 'Set-Cookie': sessionCookie(session.token) },
    );
    return true;
  }

  assertSameOrigin(request);

  if (request.method === 'POST' && url.pathname === '/api/auth/forgot-password') {
    resetRequestLimiter.consume(clientAddress(request));
    const email = validatePasswordResetRequest(await readJson(request));
    if (!mailer.enabled) {
      sendJson(response, 503, { message: 'Lösenordsåterställning är inte aktiverad. Kontakta den som driver sidan.' });
      return true;
    }
    // Account throttling has the same response for registered and unknown addresses.
    try {
      resetEmailLimiter.consume(hashPasswordResetToken(email));
    } catch (error) {
      if (!(error instanceof RateLimitError)) throw error;
      sendJson(response, 200, { message: resetRequestMessage });
      return true;
    }
    const user = store.findUserForLogin(email);
    if (user) {
      const token = createSessionToken();
      const tokenHash = hashPasswordResetToken(token);
      store.createPasswordReset(tokenHash, user.id,
        new Date(Date.now() + PASSWORD_RESET_LIFETIME_SECONDS * 1000).toISOString());
      const resetUrl = new URL('/reset-password', config.appBaseUrl);
      resetUrl.hash = `token=${token}`;
      // Send in the background so SMTP timing cannot reveal whether an account exists.
      mailer.sendPasswordReset({
        to: user.email,
        resetUrl: resetUrl.href,
        expiresInMinutes: PASSWORD_RESET_LIFETIME_SECONDS / 60,
      }).catch(() => {
        store.deletePasswordReset(tokenHash);
        console.error('Password reset email delivery failed. Check the server SMTP configuration.');
      });
    }
    sendJson(response, 200, { message: resetRequestMessage });
    return true;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/reset-password') {
    resetAttemptLimiter.consume(clientAddress(request));
    const { token, password } = validatePasswordReset(await readJson(request));
    const tokenHash = hashPasswordResetToken(token);
    if (!store.getPasswordReset(tokenHash)) {
      throw new AuthValidationError('Återställningslänken är ogiltig eller har gått ut. Begär en ny länk.');
    }
    const passwordHash = await hashPassword(password);
    if (!store.resetPassword(tokenHash, passwordHash)) {
      throw new AuthValidationError('Återställningslänken är ogiltig eller har gått ut. Begär en ny länk.');
    }
    sendJson(response, 200, { message: 'Lösenordet har ändrats. Logga in med ditt nya lösenord.' },
      { 'Set-Cookie': sessionCookie('', 0) });
    return true;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/register') {
    const { name, email, password } = validateRegistration(await readJson(request));
    registrationLimiter.consume(clientAddress(request));
    if (store.findUserForLogin(email)) {
      throw new UserAlreadyExistsError('E-postadressen används redan.');
    }
    if (store.countUsers() >= config.maxAccounts) {
      sendJson(response, 503, { message: 'Appen kan inte ta emot fler konton just nu.' });
      return true;
    }
    const passwordHash = await hashPassword(password);
    const user = store.createUser({ name, email, passwordHash });
    startSession(response, user, 201);
    return true;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/login') {
    const { email, password } = validateLogin(await readJson(request));
    loginAddressLimiter.consume(clientAddress(request));
    loginAccountLimiter.assertAllowed(email);
    const user = store.findUserForLogin(email);
    if (!user || !await verifyPassword(password, user.passwordHash)) {
      loginAccountLimiter.record(email);
      sendJson(response, 401, { message: 'Fel e-postadress eller lösenord.' });
      return true;
    }
    loginAccountLimiter.reset(email);
    const { passwordHash: _, ...publicUser } = user;
    startSession(response, publicUser);
    return true;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/logout') {
    const token = parseCookies(request).get(sessionCookieName);
    if (token) store.deleteSession(hashSessionToken(token));
    response.writeHead(204, { 'Set-Cookie': sessionCookie('', 0), 'Cache-Control': 'no-store' }).end();
    return true;
  }

  sendJson(response, 405, { message: 'Metoden stöds inte.' });
  return true;
}

async function handleApi(request, response, url) {
  const match = url.pathname.match(/^\/api\/recipes(?:\/([^/]+)(\/image)?)?$/);
  if (!match) return false;

  const id = match[1] ? decodeURIComponent(match[1]) : null;
  const user = requestUser(request);
  if (!user) {
    sendJson(response, 401, { message: 'Logga in för att se dina recept.' });
    return true;
  }
  if (!['GET', 'HEAD'].includes(request.method)) assertSameOrigin(request);
  if (!['GET', 'HEAD'].includes(request.method)) recipeWriteLimiter.consume(user.id);

  if (match[2]) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      sendJson(response, 405, { message: 'Metoden stöds inte.' });
      return true;
    }
    const image = store.getImage(id, user.id);
    if (!image) {
      sendJson(response, 404, { message: 'Bilden finns inte.' });
      return true;
    }
    const headers = {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, no-cache',
      'X-Content-Type-Options': 'nosniff',
      'ETag': `"${image.version}"`,
      'Vary': 'Cookie',
    };
    if (request.headers['if-none-match'] === headers.ETag) {
      response.writeHead(304, headers).end();
      return true;
    }
    response.writeHead(200, { ...headers, 'Content-Length': image.data.length });
    response.end(request.method === 'HEAD' ? undefined : image.data);
    return true;
  }

  if (request.method === 'GET' && !id) {
    sendJson(response, 200, store.list(user.id));
    return true;
  }
  if (request.method === 'GET' && id) {
    const recipe = store.get(id, user.id);
    sendJson(response, recipe ? 200 : 404, recipe || { message: 'Receptet finns inte.' });
    return true;
  }
  if (request.method === 'POST' && !id) {
    if (store.count(user.id) >= config.maxRecipesPerAccount) {
      sendJson(response, 409, {
        message: `Du kan spara högst ${config.maxRecipesPerAccount} recept.`,
      });
      return true;
    }
    sendJson(response, 201, store.create(await readJson(request, 1_000_000), user.id));
    return true;
  }
  if (request.method === 'PUT' && id) {
    const recipe = store.update(id, await readJson(request, 1_000_000), user.id);
    sendJson(response, recipe ? 200 : 404, recipe || { message: 'Receptet finns inte.' });
    return true;
  }
  if (request.method === 'DELETE' && id) {
    const removed = store.remove(id, user.id);
    if (!removed) sendJson(response, 404, { message: 'Receptet finns inte.' });
    else response.writeHead(204).end();
    return true;
  }

  sendJson(response, 405, { message: 'Metoden stöds inte.' });
  return true;
}

function serveStatic(response, pathname) {
  const requestedPath = pathname === '/' ? 'index.html' : pathname.slice(1);
  const safePath = normalize(requestedPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const filePath = join(publicDirectory, safePath);
  if (!filePath.startsWith(publicDirectory) || !existsSync(filePath)) {
    sendJson(response, 404, { message: 'Sidan finns inte.' });
    return;
  }

  response.writeHead(200, {
    'Content-Type': contentTypes[extname(filePath)] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  response.end(readFileSync(filePath));
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  try {
    if (request.method === 'GET' && url.pathname === '/api/health') {
      sendJson(response, 200, { status: 'ok' });
      return;
    }
    if (await handleAuth(request, response, url)) return;
    if (await handleApi(request, response, url)) return;
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      sendJson(response, 405, { message: 'Metoden stöds inte.' });
      return;
    }
    serveStatic(response, url.pathname === '/reset-password' ? '/' : url.pathname);
  } catch (error) {
    if (error instanceof RecipeValidationError || error instanceof AuthValidationError
      || error instanceof ImageValidationError) {
      sendJson(response, 400, { message: error.message });
      return;
    }
    if (error instanceof UserAlreadyExistsError) {
      sendJson(response, 409, { message: error.message });
      return;
    }
    if (error instanceof RateLimitError) {
      sendJson(response, 429, { message: error.message });
      return;
    }
    console.error(error);
    sendJson(response, 500, { message: 'Något gick fel på servern.' });
  }
});

server.listen(config.port, config.host, () => {
  const displayHost = ['0.0.0.0', '::'].includes(config.host) ? 'localhost' : config.host;
  console.log(`Recipe collection available at http://${displayHost}:${config.port}`);
});

const shutdown = () => {
  server.close(() => {
    store.close();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
