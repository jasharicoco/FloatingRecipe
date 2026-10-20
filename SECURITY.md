# Security

Report vulnerabilities through the repository's **Security → Advisories → Report a vulnerability** option when available. If private reporting is not enabled, ask the maintainer for a private reporting channel without including vulnerability details. Do not publish credentials, databases, or user data in an issue.

## Accounts and sessions

Recipes and uploaded images require an authenticated session and are scoped to their owner. Passwords are hashed with scrypt; only session-token hashes are stored in SQLite. This does not encrypt the database: an operator with database access can read recipe contents and images.

Session cookies use `HttpOnly` and `SameSite=Strict`, plus `Secure` in production. Sessions last 400 days by default and are renewed when the app loads. Set `SESSION_DAYS` to a lower value if appropriate. Sign out before leaving a shared device; signing out ends the current session only.

Password reset links use cryptographically random tokens, expire after 30 minutes, and work once. Only their hashes are stored. A new request replaces the previous link. Password changes consume the token and revoke all of that account's sessions in one database transaction. Request responses are the same for known and unknown addresses; reset requests and attempts are rate-limited.

Tokens travel in the URL fragment, which is not sent to the web server or included in HTTP referrers. The client removes the fragment from browser history when it opens the form. SMTP delivery failures are logged without the email address, credentials, or token. Reset links use the configured `APP_BASE_URL`, never a request header.

The app has no admin role, email verification, or interface for revoking individual sessions on other devices.

## Operating an instance

Use `NODE_ENV=production` behind HTTPS and keep Node.js reachable only through the reverse proxy. In production, the server trusts `X-Real-IP` for IP-based rate limits; the supplied Nginx configuration sets that header.

Registration, sign-in, password reset, and recipe writes are rate-limited in memory. Limits reset when the process restarts and are not shared between processes. Account and recipe quotas are configurable; see [README.md](README.md#configuration).

Keep configuration and private data out of Git. Local `.env` files, databases under `data/`, private keys, and `secrets/` are ignored; custom database paths need equivalent protection. Keep the production environment file outside the checkout with restrictive permissions. Store deployment credentials in the GitHub **production** environment secrets.

Protect database backups as private user data. See [DEPLOYMENT.md](DEPLOYMENT.md) for the supplied HTTPS setup, restricted SSH command, and backup procedure.
