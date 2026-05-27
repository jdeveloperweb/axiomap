# Changelog

All notable changes to AxioMap are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/), and the project adheres to
semantic versioning.

## [Unreleased]

### Added

- **Monorepo & toolchain** — pnpm workspace with `@axiomap/core`,
  `@axiomap/cli`, `@axiomap/analyzer-typescript`, `@axiomap/mcp-server`,
  `@axiomap/github-action` and `@axiomap/test-utils`; TypeScript (strict),
  Vitest, ESLint, Prettier and tsup.
- **Configuration** — `.axiomap/config.yml` loader with Zod validation,
  defaults, POSIX path normalization and human-readable errors.
- **Scanner** — file discovery honoring include/exclude, `.gitignore` and
  always-on sensitive ignores; deterministic file classification.
- **TypeScript/JavaScript analyzer** — import/export extraction via the
  TypeScript parser; relative, `index`, `.js`→`.ts` and tsconfig-alias
  resolution; external package detection.
- **Dependency graph** — graph builder, adjacency queries, Tarjan cycle
  detection and per-module instability metrics.
- **Policy engine** — boundary, cycle, critical-path-without-tests,
  high-coupling and missing-agent-context rules.
- **Scoring** — deterministic architecture health score/grade and PR risk score.
- **Reports & generators** — Markdown and JSON reports; `AGENTS.md`,
  `CODEBASE_MAP.md`, `ARCHITECTURE.md` and Copilot instructions.
- **CLI** — `init`, `scan`, `check`, `map`, `agent-context`, `diff` with correct
  exit codes, colors and `--verbose`.
- **GitHub Action** — composite action running `axiomap check` in CI.
- **MCP server** — `axiomap-mcp` exposing six codebase-intelligence tools over
  stdio.
- **Example** — `examples/typescript-service` with an intentional boundary
  violation and an untested critical path.
- **Docs** — configuration, CLI, scoring, architecture, GitHub Action and MCP.
