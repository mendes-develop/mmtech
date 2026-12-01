# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Lint Commands
- Build: `bun run build` (uses Turborepo)
- Format: `bun run format` (Biome formatter)
- Run tests: `bun run server:test` (Jest for server package)
- Run a single test: `bun run server:test -t "test name pattern"`
- UI Storybook: `bun run ui:storybook`
- Dev server: `bun run --filter <app-name> dev` (e.g., `bun run --filter docs dev`)

## Versioning & Changelogs (Changesets)
- Versions and changelogs are managed by Changesets, with Bun: `bun run changeset`, `bun run changeset version`.
- Libraries in `packages/*` are versioned, each with its own `CHANGELOG.md`. `apps/docs` is not versioned (see `.changeset/config.json` `ignore`).
- Do not bump a package version by hand, and do not edit a package's `CHANGELOG.md` directly.
- Add a changeset (`bun run changeset`) for a user-facing change to a `packages/*` library: pick the bump (patch, minor, major) and write one line. Use `bun run changeset --empty` if a PR needs no release.
- No changeset is needed for docs-only, CI-only, or internal changes to apps.
- The "Version packages" PR is opened by the `Release` workflow (`.github/workflows/release.yml`), which is started by hand. Henry merges it. Nothing is published to npm.

## Vercel Deployments

The Hobby plan runs one build at a time. To avoid a build queue pile-up:

- **`turbo-ignore` is configured** — `apps/docs/vercel.json` sets `ignoreCommand: "npx turbo-ignore docs"`. Vercel will skip the `docs` build automatically when a commit does not affect the `docs` dependency graph (e.g. a change only to `packages/server` or `apps/web`). No action needed on your part.
- **Skip a build manually** — Add `[skip vercel]` to a commit message when you know a preview is not needed (e.g. doc fixes, config tweaks, WIP commits).
- **Push once per PR, not per commit** — Each push to a branch queues a new build. Do your work locally and push when the branch is ready rather than after every small commit.
- **Branch deploys** — Only `main` and open PR branches are built. Avoid pushing worktree or throwaway branches to the remote unless they have an open PR.

## Code Style Guidelines
- Use tabs for indentation (Biome configured)
- Use double quotes for strings
- TypeScript with strict mode enabled
- Follow NextJS conventions for app directory structure
- Use TailwindCSS for styling
- Import organization: imports are automatically organized by Biome
- Error handling: use Zod for validation and type safety
- Naming: PascalCase for components, camelCase for variables/functions
- File structure: Follow monorepo patterns with packages and apps directories
