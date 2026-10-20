# Deploy to a VPS

The included setup uses a single Node.js process behind Nginx on Ubuntu or Debian. The [GitHub Actions workflow](.github/workflows/deploy.yml) runs tests and syntax checks, then deploys the exact commit from `main` over SSH.

## 1. Prepare the server

Install Node.js 22.13.0 or later, npm, Git, curl, Nginx, and systemd. The service template expects Node.js at `/usr/bin/node`; `node` and `npm` must also work in a non-interactive SSH session. Install Certbot with its Nginx plugin for HTTPS and the `sqlite3` CLI for backups.

Create a dedicated SSH deployment user with sudo access for initial setup. The commands below use `deploy`; replace it and `recipes.example.com` with your own values. Point the domain's DNS records at the server and allow HTTP and HTTPS traffic.

As the deployment user, clone and check the app:

```bash
sudo install -d -o deploy -g deploy -m 755 /var/www/floating-recipe
git clone https://github.com/YOUR_GITHUB_USER/FloatingRecipe.git /var/www/floating-recipe
cd /var/www/floating-recipe
npm ci
npm test
npm run build
```

Run the initial setup:

```bash
sudo env APP_DOMAIN=recipes.example.com DEPLOY_USER=deploy \
  /var/www/floating-recipe/deploy/bootstrap-vps.sh
```

The script creates a separate `floating-recipe` service user, the database directory, environment file, systemd service, Nginx site, and a sudo rule that lets `deploy` restart only this service. It starts the service and checks `/api/health`.

| Location | Purpose |
| --- | --- |
| `/var/www/floating-recipe` | Checkout owned by the deployment user |
| `/var/lib/floating-recipe/recipes.sqlite` | Database owned by the service user |
| `/etc/floating-recipe.env` | Production settings, owned by root with mode `600` |
| `/etc/systemd/system/floating-recipe.service` | App service |
| `/etc/nginx/sites-available/recipes.example.com` | Reverse proxy configuration |

These paths and port `5171` are shared by the supplied templates. If you change them, update the service, Nginx configuration, and deployment script together. The bootstrap script replaces configuration files, including the environment and Nginx site; use it for initial setup, not routine updates.

## 2. Enable HTTPS

```bash
sudo certbot --nginx -d recipes.example.com
curl --fail https://recipes.example.com/api/health
```

Keep the app bound to `127.0.0.1`. Only Nginx should be publicly accessible: production uses secure session cookies and trusts the client address supplied by the proxy. Sign-in requires HTTPS in production.

The bootstrap settings match [`.env.example`](.env.example), with `NODE_ENV=production` and `RECIPE_DB_PATH=/var/lib/floating-recipe/recipes.sqlite`. To change quotas or session lifetime, edit `/etc/floating-recipe.env` and restart the service:

```bash
sudoedit /etc/floating-recipe.env
sudo systemctl restart floating-recipe.service
```

New databases contain no accounts or recipes. Create an account through the app; there is no admin login or default password.

## Password reset email

Add your SMTP provider's settings to `/etc/floating-recipe.env` using `sudoedit`. These are examples only; keep actual credentials on the server:

```dotenv
APP_BASE_URL=https://recipes.example.com
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_FROM="Mina receptlappar <no-reply@example.com>"
SMTP_USER=your-smtp-user
SMTP_PASS=your-smtp-password
```

Use an authorized sender address. Port `587` uses STARTTLS with `SMTP_SECURE=false`; port `465` uses immediate TLS with `SMTP_SECURE=true`. Production requires encrypted SMTP and an HTTPS `APP_BASE_URL`. Reset URLs use this configured origin, not the incoming Host header. The environment file must remain owned by root with mode `600`.

After installing the app's dependencies, verify the connection and authentication without sending a message:

```bash
cd /var/www/floating-recipe
sudo /usr/bin/node --env-file=/etc/floating-recipe.env scripts/verify-smtp.js
sudo systemctl restart floating-recipe.service
```

The check never prints credentials. It confirms SMTP connectivity and authentication, but not inbox delivery. To check delivery, use **Glömt lösenord?** with an account you control. Links last 30 minutes and work once; changing a password revokes that account's sessions. Requests for unknown addresses get the same response, without an email. If SMTP is absent, password reset reports that it is unavailable.

## 3. Configure GitHub deployment

As the deployment user, install the restricted SSH command outside the checkout:

```bash
install -d -m 700 "$HOME/bin"
install -m 700 /var/www/floating-recipe/deploy/deploy-on-vps.sh "$HOME/bin/deploy-floating-recipe"
```

Create a deployment-only Ed25519 key. Add its public key to the deployment user's `~/.ssh/authorized_keys` with the forced command below. Keep the `.ssh` directory at mode `700` and `authorized_keys` at `600`.

```text
restrict,command="/home/deploy/bin/deploy-floating-recipe" ssh-ed25519 PUBLIC_KEY github-actions-floating-recipe
```

The command accepts only `deploy <40-character commit SHA>` and verifies that the commit belongs to `origin/main`. Keep a separate administrator key for server maintenance.

In your GitHub repository, create a **production** environment under **Settings → Environments**, restrict it to `main`, and add these environment secrets:

| Secret | Value |
| --- | --- |
| `VPS_HOST` | VPS IP address or hostname |
| `VPS_USER` | Deployment user, such as `deploy` |
| `VPS_PORT` | SSH port; defaults to `22` when omitted |
| `VPS_SSH_PRIVATE_KEY` | Private deployment key |
| `VPS_KNOWN_HOSTS` | Verified server host key in `known_hosts` format; use `[host]:port` for a nonstandard port |

Verify the server's SSH host-key fingerprint through a trusted connection before storing it. The workflow uses strict host-key checking.

Pushes to `main` now run **Deploy production**. You can also run it manually from the Actions tab with `main` selected. The server resets its checkout to the tested commit, runs `npm ci` and `npm run build`, restarts the service, and checks its health. Keep local edits and configuration outside the deployment checkout.

If `deploy/deploy-on-vps.sh` changes, reinstall the copy in `$HOME/bin`. Service and Nginx template changes also need to be applied on the server; the workflow only updates the app checkout and restarts it.

## Updates and backups

Back up the database before deploying schema changes. Migrations in `migrations/` run once, in filename order, when the server starts. Review new migrations before deploying; older migration `003` removes legacy seed recipes. Migrations `004` and `005` add image and password reset tables without changing existing recipes, accounts, or sessions.

Recipes and their images are stored in the same database. Images need no upload directory or extra environment settings. The editor compresses images before upload, keeping recipe requests below the supplied Nginx setup's default 1 MiB body limit.

Use SQLite's online backup command with a unique destination filename. For example:

```bash
sudo install -d -m 700 /var/backups/floating-recipe
sudo sqlite3 /var/lib/floating-recipe/recipes.sqlite \
  '.backup /var/backups/floating-recipe/recipes-before-update.sqlite'
sudo chmod 600 /var/backups/floating-recipe/recipes-before-update.sqlite
```

Alternatively, stop the service before copying the database. Copying only the main database file while the app is running can omit changes in SQLite's WAL file. Backups contain private account data and images; keep a protected copy off the server and verify that you can restore it.

To restore, stop `floating-recipe.service`, preserve the current database and any `-wal`/`-shm` files together, and replace them with the consistent backup. Give the restored database to `floating-recipe:floating-recipe` with mode `600`, then start the service. Restoring a backup discards changes made since that backup; starting newer code will apply any pending migrations again.

## Troubleshooting

```bash
sudo systemctl status floating-recipe.service
sudo journalctl -u floating-recipe.service -n 100 --no-pager
sudo nginx -t
curl --fail http://127.0.0.1:5171/api/health
```

The health endpoint confirms that the process is responding. Also check registration or sign-in through HTTPS after deployment.
