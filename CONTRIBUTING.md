# Contributing to AxioMap

Thanks for your interest in improving AxioMap!

## Prerequisites

- Node.js >= 20
- pnpm >= 9 (`corepack enable` or `npm i -g pnpm`)

## Setup

```bash
pnpm install
pnpm build
pnpm test
```

## Useful commands

| Command           | Purpose                                  |
| ----------------- | ---------------------------------------- |
| `pnpm typecheck`  | Type-check the whole workspace.          |
| `pnpm lint`       | Lint with ESLint.                        |
| `pnpm test`       | Run the Vitest suite.                    |
| `pnpm build`      | Build all packages with tsup.            |
| `pnpm axiomap …` | Run the CLI from source.                 |

## Project layout

See [`docs/architecture.md`](./docs/architecture.md). In short: `@axiomap/core`
holds the deterministic engine; `@axiomap/analyzer-typescript` extracts imports
and is injected into the core; `@axiomap/cli` and `@axiomap/mcp-server` are
thin wrappers.

## Guidelines

- **Keep the core deterministic.** No network calls, no LLMs, no reliance on
  wall-clock time (inject `generatedAt` where needed).
- **Test what you add.** Prefer pure functions; the policy/scoring/report layers
  are unit-tested, and end-to-end behavior is covered with fixtures.
- **Stable outputs.** Generated documents are timestamp-free and snapshot-tested
  (`pnpm test`). Update snapshots intentionally with `pnpm test -u`.
- **Cross-platform.** Paths are POSIX-normalized internally; avoid OS-specific
  assumptions. (Note: pass POSIX-style `cwd` to globbing utilities.)
- **Friendly errors.** Throw `AxioMapError` subclasses with a stable `code`;
  the CLI renders them without stack traces unless `--verbose`.

## Before opening a PR

Run the full gate locally:

```bash
pnpm typecheck && pnpm lint && pnpm build && pnpm test
```

Run `axiomap check` against your branch — AxioMap dogfoods its own rules.
