# Contributing

Suggestions and pull requests are welcome.

Follow [README.md](README.md#run-locally) to run the app. Create your own local account; there is no seeded login.

1. Create a dedicated branch and keep the change focused.
2. Use the existing plain JavaScript, CSS, and Node.js patterns. Add dependencies only when they solve a clear need.
3. Keep interface text in Swedish and repository documentation in English. Update relevant copy and documentation when behavior changes.
4. Run `npm test` and `npm run lint`. For interface changes, also check desktop, touch layouts, and keyboard navigation.
5. Describe the resulting behavior and validation in your pull request.

Add database changes as new numbered SQL files in `migrations/`; do not edit migrations that may already have run. Preserve existing accounts and recipes, and cover migration behavior with a relevant test.

Do not commit `.env`, databases, credentials, or real user data. Use temporary databases for tests. New public images need a clear source and license; update [photo credits](public/images/recipes/LICENSES.md) and the visible **Bildkällor** credits when changing example photos.

Report security issues as described in [SECURITY.md](SECURITY.md), not in a public issue.
