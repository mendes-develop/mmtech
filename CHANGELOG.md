# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Fixed
- Payments return 503 "Payments are not configured for this country" instead of 500 when a country's Stripe secret or webhook key is missing. The Stripe key check no longer throws for the whole app.
- Subscriptions send the product's service fee to Stripe as `application_fee_percent` (`serviceFeeCents / amountCents`), so the platform fee is charged on each invoice.

### Added
- Rate limiting on the public `POST /api/payments/checkout/:productId` and `POST /api/payments/subscriptions/:productId`: 20 requests per minute per client IP, returns 429 with `Retry-After`. Counters are in memory, so the limit is per server instance.
- Payments test app at `/payments-test` (docs): business login, add products (one-time or monthly), customer pays with Stripe Elements, start and cancel subscriptions.
- Server: products (`POST/GET /api/payments/products`), public product checkout (`POST /api/payments/checkout/:productId`), subscriptions (`POST /api/payments/subscriptions/:productId`, `GET /api/payments/subscriptions`, `POST /api/payments/subscriptions/:id/cancel`). Webhook now syncs subscription events. Migration 0003.
- Payments on the server: `POST /api/payments/intents` (create a Stripe PaymentIntent for the logged-in business, with platform fee) and `POST /api/payments/webhook/:country` (signature-verified Stripe webhook). Adds a `payments` table and `stripe_account_id` / `stripe_country` on `business` (migration 0002). Ported from Fasto's payments flow.

### Changed
- Docs app is served on oly.ambtech.icu instead of docs.ambtech.icu.
- Auto-deploy on push to `main` is enabled for the Docs app in Coolify.
- Deploy from `mendes-develop/mmtech` on push to `main` (GitHub webhook to Coolify).
- Stop tracking `packages/server/.env.test` and ignore it in `.gitignore`, so local test secrets are not committed.
