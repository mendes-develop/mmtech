# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed
- Deploy from `mendes-develop/mmtech` on push to `main` (GitHub webhook to Coolify).
- Stop tracking `packages/server/.env.test` and ignore it in `.gitignore`, so local test secrets are not committed.
