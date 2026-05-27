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
- **One-command setup** — `axiomap init` is now interactive (asks whether to
  enable AI and which provider) and, by default, runs the analysis and generates
  reports + `AGENTS.md`/`CODEBASE_MAP.md`/`ARCHITECTURE.md` in one step
  (`--no-generate` to skip, `-y` for non-interactive defaults).
- **Stack detection** — the analyzed dependencies are mapped to a friendly tech
  stack (Spring, LangChain4j, JPA, React, Django, …), shown in `ARCHITECTURE.md`,
  `CODEBASE_MAP.md` and `AGENTS.md`.
- **Richer `ARCHITECTURE.md`** — now a specification: purpose, stack, modules
  with inferred **roles** (HTTP adapter / business logic / data access / domain)
  and instability, key files, boundaries, risks and next steps.
- **AI-enriched docs** — when AI is enabled, `init` rewrites `AGENTS.md`,
  `CODEBASE_MAP.md` and `ARCHITECTURE.md` with the model (grounded on the
  deterministic baseline so facts are preserved) and adds a natural-language
  `OVERVIEW.md`. The model receives a rich payload (per-module files,
  module-to-module dependencies, key files with their dependencies, cycles) and
  a generous token budget, and is prompted for detailed, per-module/per-file
  documentation. The files are generated **concurrently — one AI call per file —
  with a live progress bar per file** (in a TTY; a plain line per file
  otherwise). Each step degrades gracefully to the deterministic version if the
  AI call fails (e.g. no API key).
- **Monorepo & subproject support** — `init` detects languages and tsconfig
  path aliases (`@/*`) **recursively** (root + subprojects), and include globs
  are layout-agnostic (`**/*.ext`), so code in `web-ui/`, `service/`, etc. is
  found and `@/...` imports resolve. Build/output dirs (`target`, `.next`,
  `out`, `vendor`, `.venv`, …) are always ignored.
- **Module detection across roots** — modules are detected per top-level root
  and by descending to the first branching folder level, so a Next.js + Java
  monorepo yields real modules (`git-cvs/app`, `git-cvs/lib`, `service/...`)
  instead of one bucket.
- **Automatic module detection** — when no modules are configured (or they
  match nothing), modules are derived from the directory structure below the
  common source root, so the codebase map and per-module metrics
  (inbound/outbound/instability) are meaningful out of the box.
- **Cross-language test detection** — tests are recognized by built-in
  conventions (`src/test/**`, `*Test.java`, `test_*.py`, `*_test.go`,
  `__tests__`) in addition to configured patterns; `init` writes
  language-appropriate test patterns and no longer emits dead example
  modules/boundaries.
- **Language registry** — pluggable analyzers selected via `languages: [...]`;
  `init` auto-detects languages, generates language-appropriate include/exclude
  globs, and `--language` overrides. New languages slot in without changing the
  analysis core.
- **Python analyzer** (`@axiomap/analyzer-python`) — extracts `import` and
  `from … import …` statements (relative and absolute), resolves modules,
  packages (`__init__.py`) and `src/` roots, and detects external packages.
- **Java analyzer** (`@axiomap/analyzer-java`) — extracts `import` /
  `import static` / wildcard imports, resolves fully-qualified class names
  against Maven/Gradle source roots (with nested-class fallback), and groups
  external packages by prefix.
- **Optional AI** (`@axiomap/ai`, off by default) — `axiomap explain` with
  Anthropic/OpenAI/local providers; API key read from an env var (never stored),
  `--redact` and `--dry-run` for transparency. The core remains AI-free.
- **Docs** — configuration, CLI, scoring, architecture, GitHub Action, MCP and AI.
