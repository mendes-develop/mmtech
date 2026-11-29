# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Fixed
- Payments return 503 "Payments are not configured for this country" instead of 500 when a country's Stripe secret or webhook key is missing. The Stripe key check no longer throws for the whole app.

### Added
- Payments on the server: `POST /api/payments/intents` (create a Stripe PaymentIntent for the logged-in business, with platform fee) and `POST /api/payments/webhook/:country` (signature-verified Stripe webhook). Adds a `payments` table and `stripe_account_id` / `stripe_country` on `business` (migration 0002). Ported from Fasto's payments flow.

### Changed
- Docs app is served on oly.ambtech.icu instead of docs.ambtech.icu.
- Auto-deploy on push to `main` is enabled for the Docs app in Coolify.
- Deploy from `mendes-develop/mmtech` on push to `main` (GitHub webhook to Coolify).
- Stop tracking `packages/server/.env.test` and ignore it in `.gitignore`, so local test secrets are not committed.
