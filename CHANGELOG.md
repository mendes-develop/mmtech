# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- `@repo/payments` package: Stripe PaymentIntents for US (USD) and Brazil (BRL) with platform fee, signature-verified webhooks, and offline tests. Ported from Fasto's payments flow.

### Changed
- Docs app is served on oly.ambtech.icu instead of docs.ambtech.icu.
- Auto-deploy on push to `main` is enabled for the Docs app in Coolify.
- Deploy from `mendes-develop/mmtech` on push to `main` (GitHub webhook to Coolify).
- Stop tracking `packages/server/.env.test` and ignore it in `.gitignore`, so local test secrets are not committed.
