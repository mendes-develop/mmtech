# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Migrations run on merge: `.github/workflows/migrate.yml` applies Drizzle migrations to the production database when files in `packages/server/migrations/` change on `main`. Each run waits for approval in the `production` environment. Runs only on push to `main`, with no manual trigger. Safe to re-run.
- Migration SQL check on pull requests: `.github/workflows/migrate-check.yml` applies the migrations to a throwaway SQLite file on the runner. It has no secrets and no `production` environment, so it never touches a real database.

### Changed
- Docs app is served on oly.ambtech.icu instead of docs.ambtech.icu.
- Auto-deploy on push to `main` is enabled for the Docs app in Coolify.
- Deploy from `mendes-develop/mmtech` on push to `main` (GitHub webhook to Coolify).
- Stop tracking `packages/server/.env.test` and ignore it in `.gitignore`, so local test secrets are not committed.
