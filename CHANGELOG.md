# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed
- Chromatic visual review no longer blocks PRs: the workflow sets `exitZeroOnChanges: true`, so visual changes are reported but the check passes.
- Payments test page (`/payments-test`) uses design system components from `@repo/ui` (Button, Input, Select, Card, Alert) instead of raw HTML controls and a local `PayForm` layout. Behavior is unchanged.
- Docs app is served on oly.ambtech.icu instead of docs.ambtech.icu.
- Auto-deploy on push to `main` is enabled for the Docs app in Coolify.
- Deploy from `mendes-develop/mmtech` on push to `main` (GitHub webhook to Coolify).
- Stop tracking `packages/server/.env.test` and ignore it in `.gitignore`, so local test secrets are not committed.

### Fixed
- Migration check against production structure starts from the production baseline (`0001_red_jazinda`). The copy records that migration as applied, so only newer migrations run and the check no longer re-creates existing tables.
- Auth tests: the "non-existent email" login test now calls login (it called register), and checks for 404 "User not found". The logout test also checks the response body and that both cookies are cleared. Added middleware tests that use real JWTs: valid, missing, wrong-secret, tampered, expired, and malformed tokens. No change to `/auth` behavior.
- Payments return 503 "Payments are not configured for this country" instead of 500 when a country's Stripe secret or webhook key is missing. The Stripe key check no longer throws for the whole app.
- Subscriptions send the product's service fee to Stripe as `application_fee_percent` (`serviceFeeCents / amountCents`), so the platform fee is charged on each invoice.

### Added
- Migration check against production structure: on pull requests that change migrations, `.github/workflows/migrate-check.yml` copies production's table structure (read only, no rows) into a runner-local file and applies the PR's migrations to it. Catches problems an empty database misses, such as a table that already exists in production.
- Design system: icons come from `@repo/ui/components/icons` (dog-walking pages no longer import `lucide-react`); typography components `Heading`, `Text`, `List` and `ListItem` in `@repo/ui`; and `FormElement`, which renders a real form element. Each has Storybook stories.
- Email sender in `packages/server/src/utils/email.ts`: an `EmailSender` interface with `send(to, subject, html)`, plain HTML only. The Gmail sender uses nodemailer over `smtp.gmail.com:587` and reads `EMAIL_ACCOUNT` and `EMAIL_PASSWORD` from the environment. If either is missing it reports "not configured" and opens no connection. Not wired into any route yet, so nothing sends email on merge. Tests use a mocked transport and never send real mail.
- `refresh_tokens` table (migration `0004_refresh_tokens`): stores a hash of each refresh token, never the raw token, with owner (`auth_id`), expiry, a `revoked` flag (default false), and `replaces_id` to link a rotated token to the one it replaced. Schema only, no routes or behavior change. Note: runs on merge to `main`, so it needs production approval, and production's migration tracking must be fixed first.
- Rate limiting on the public `POST /api/payments/checkout/:productId` and `POST /api/payments/subscriptions/:productId`: 20 requests per minute per client IP, returns 429 with `Retry-After`. Counters are in memory, so the limit is per server instance.
- Payments test app at `/payments-test` (docs): business login, add products (one-time or monthly), customer pays with Stripe Elements, start and cancel subscriptions.
- Server: products (`POST/GET /api/payments/products`), public product checkout (`POST /api/payments/checkout/:productId`), subscriptions (`POST /api/payments/subscriptions/:productId`, `GET /api/payments/subscriptions`, `POST /api/payments/subscriptions/:id/cancel`). Webhook now syncs subscription events. Migration 0003.
- Payments on the server: `POST /api/payments/intents` (create a Stripe PaymentIntent for the logged-in business, with platform fee) and `POST /api/payments/webhook/:country` (signature-verified Stripe webhook). Adds a `payments` table and `stripe_account_id` / `stripe_country` on `business` (migration 0002). Ported from Fasto's payments flow.
- Migrations run on merge: `.github/workflows/migrate.yml` applies Drizzle migrations to the production database when files in `packages/server/migrations/` change on `main`. Each run waits for approval in the `production` environment. Runs only on push to `main`, with no manual trigger. Safe to re-run.
- Migration SQL check on pull requests: `.github/workflows/migrate-check.yml` applies the migrations to a throwaway SQLite file on the runner. It has no secrets and no `production` environment, so it never touches a real database.

### Removed
- Stop tracking `packages/server/local.db` and ignore local dev databases (`local.db`, `-shm`, `-wal`) in `.gitignore`. Local test data is not committed.

