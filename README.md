# Mina receptlappar

FloatingRecipe is a small recipe app with a Swedish interface. Each account has a private collection of free-form recipe notes, with instant search across titles and text.

The app uses plain HTML, CSS, and JavaScript, a Node.js HTTP server, and SQLite. Nodemailer is the only npm dependency and handles password reset email. There is no frontend build step.

## Using the app

- Create an account, then add recipes with a title, free-form text, a color, and one optional image.
- Search by any word in the title or recipe text. Results update as you type.
- Cards show text first. Mouse hover or keyboard focus reveals the image; a click or tap opens the recipe. On touch devices, cards keep showing text.
- Open a recipe and choose **Redigera** to change it, including adding, replacing, or removing an image later.
- Select the image in an open recipe to view the whole image. It fits within the screen without cropping or upscaling. Closing it returns to the recipe.

The public landing page has eight example recipes you can explore without an account. New accounts start empty. There are no seeded accounts, default passwords, or admin roles.

Forgot your password? Choose **Glömt lösenord?** at sign-in. When SMTP is configured, the app emails a link that works once and expires after 30 minutes. Requesting a new link replaces the old one. Saving a new password signs out all existing sessions; your recipes and images are preserved.

![Example recipes on the public landing page](public/app-preview.jpg)

### Images

The editor accepts browser-readable images up to 20 MiB and 60 megapixels. Before upload, it converts the image to JPEG, flattens transparency onto white, and resizes it to at most 1,280 pixels on its longest side. It may reduce the size and quality further to stay within 512,000 bytes. **The original file is not kept**, so the saved image may have less detail than the original.

Recipe images are private to the account and stored in the same SQLite database as recipes. Landing-page example photos are separate, public files in `public/images/recipes/`.

## Run locally

Requires Node.js **22.13.0 or later** and npm. This is the first Node.js 22 version that exposes [`node:sqlite` without an extra flag](https://nodejs.org/download/release/v22.13.0/docs/api/cli.html#--experimental-sqlite).

```bash
npm ci
cp .env.example .env
npm start
```

Open [http://localhost:5171](http://localhost:5171) and create an account. The database and schema are created automatically on startup. Use `npm run dev` to restart the server when source files change; reload the browser to see client changes.

## Configuration

The server reads `.env` from the working directory. Existing environment variables take precedence. Never commit `.env` or a database containing user data.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test`, or `production`; production enables secure cookies and trusts Nginx's `X-Real-IP` header |
| `HOST` | `127.0.0.1` | Address to listen on |
| `PORT` | `5171` | HTTP port |
| `RECIPE_DB_PATH` | `./data/recipes.sqlite` | SQLite file; relative paths resolve from the project root |
| `SESSION_DAYS` | `400` | Session lifetime, renewed when the app loads; 1–400 days |
| `MAX_ACCOUNTS` | `250` | Maximum registered accounts; 1–100,000 |
| `MAX_RECIPES_PER_ACCOUNT` | `500` | Maximum recipes per account; 1–10,000 |

### Password reset email

SMTP is optional for local development. Without it, the app clearly reports that password reset is unavailable; it never returns or logs a reset link. For local email testing, point it at a local SMTP inbox. For production, set these values in the server's protected environment file:

| Variable | Purpose |
| --- | --- |
| `APP_BASE_URL` | Public HTTPS origin, such as `https://recipes.example.com`; reset links never use the request's Host header |
| `SMTP_HOST` | SMTP hostname |
| `SMTP_PORT` | Port; defaults to `587`, or `465` with `SMTP_SECURE=true` |
| `SMTP_SECURE` | `true` for immediate TLS, `false` for STARTTLS; production requires encryption |
| `SMTP_FROM` | Authorized sender, optionally with a display name |
| `SMTP_USER`, `SMTP_PASS` | SMTP credentials; set both, or leave both empty for an authorized local relay |

Never put real SMTP credentials in code, documentation, or commits. See [DEPLOYMENT.md](DEPLOYMENT.md#password-reset-email) for server setup and a connection check that sends no email.

See [`.env.example`](.env.example) for a local configuration and [SECURITY.md](SECURITY.md) for session and deployment considerations.

## Development

```bash
npm test
npm run lint
```

Tests cover authentication, storage, migrations, images, API access, password reset through a local SMTP server, and rate limiting. `lint` checks JavaScript syntax. `npm run build` runs the same syntax checks for deployment; it does not generate a bundle.

| Path | Contents |
| --- | --- |
| `public/` | Interface, styles, and public assets |
| `server.js` | HTTP routes and static files |
| `lib/` | Authentication, configuration, storage, image validation, email, and rate limiting |
| `migrations/` | Numbered SQL migrations applied once on startup |
| `test/` | Tests using Node.js's built-in test runner |
| `deploy/` | VPS setup, systemd, Nginx, and restricted SSH deployment |
| `scripts/` | SMTP connection check without sending email |

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

## Deploy

The included GitHub Actions workflow can deploy `main` to a VPS after tests pass. Setup, HTTPS, updates, and database backups are described in [DEPLOYMENT.md](DEPLOYMENT.md).

## License

The code is licensed under [MIT](LICENSE). Example photographs have their own licenses: see [photo credits](public/images/recipes/LICENSES.md) and **Bildkällor** in the landing-page footer. Keep those credits when reusing the photographs.
