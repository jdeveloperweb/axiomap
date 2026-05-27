<div align="center">

![AxioMap — Codebase intelligence for humans and AI agents](./assets/axiomap_banner.png)

# AxioMap

**Codebase intelligence for humans and AI agents.**

Map your codebase, detect architectural risk, and generate high-quality context
for AI coding agents — **local-first, deterministic, and with no required LLM.**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A520-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Local-first](https://img.shields.io/badge/local--first-no%20LLM%20required-8b5cf6)
![PRs welcome](https://img.shields.io/badge/PRs-welcome-ff69b4)

[Quickstart](#quickstart) · [Commands](#commands) · [How it works](#how-it-works) · [Docs](#documentation) · [Example](#example)

</div>

---

## Why

AI made code cheap. **Architecture is now the bottleneck.**

Coding agents generate changes fast, but they degrade a codebase when they lack
repository-specific context: real architecture, module boundaries, critical
paths and validation rules. AxioMap turns your repo into something both humans
and agents can understand — a living architecture map plus agent-ready
instructions — and guards it in CI.

## Features

- 🗺️ **Dependency graph** for TypeScript / JavaScript (imports, re-exports, dynamic, type-only)
- 🚧 **Architecture boundary** checks (`domain` must not import `http`, …)
- 🔄 **Circular dependency** detection (Tarjan SCC)
- 🎯 **Critical-path** test-gap and **high-coupling** detection
- 📊 Deterministic **architecture health score** and **PR risk score**
- 🤖 Generates **`AGENTS.md`**, `CODEBASE_MAP.md`, `ARCHITECTURE.md` and Copilot instructions
- ✅ CI-friendly **`check`** with meaningful exit codes, plus a **GitHub Action**
- 🔌 **MCP server** exposing codebase intelligence to AI clients
- 📦 Markdown **and** JSON reports — stable and snapshot-friendly

## Quickstart

```bash
# in your repository
npx axiomap init            # create .axiomap/config.yml
npx axiomap scan            # analyze and write reports
npx axiomap agent-context   # generate AGENTS.md + CODEBASE_MAP.md
npx axiomap check           # CI gate — exits non-zero on violations
```

Example output:

```text
AxioMap Scan

Project: typescript-service
Files analyzed: 9
Modules detected: 5
Circular dependencies: 0
Boundary violations: 1
Critical files without tests: 1
Architecture health: 77/100 (C)
```

## How it works

```text
SCAN ──▶ UNDERSTAND ──▶ ANALYZE ──▶ PREPARE ──▶ EMPOWER
 scan &     build a       detect      generate     give agents
 index    dependency     risks &     context &    the context
 files       graph      boundaries    AGENTS.md   to change safely
```

The core is **deterministic**: no network, no LLM, stable outputs. Everything is
driven by a versioned `.axiomap/config.yml` that lives in your repo and is
reviewed in pull requests like any other code.

## Commands

| Command                 | What it does                                                |
| ----------------------- | ----------------------------------------------------------- |
| `axiomap init`          | Create `.axiomap/config.yml` and the reports directory.     |
| `axiomap scan`          | Analyze the repo; write Markdown/JSON reports.              |
| `axiomap check`         | CI mode; exit `1` on error findings or low health.          |
| `axiomap map`           | Generate `CODEBASE_MAP.md` and `ARCHITECTURE.md`.           |
| `axiomap agent-context` | Generate `AGENTS.md` / Copilot instructions / codebase map. |
| `axiomap diff`          | Score the architectural risk of a git diff.                 |
| `axiomap explain`       | Explain findings via the **optional** AI integration.       |

See [docs/cli.md](./docs/cli.md) for flags and exit codes.

## Languages & optional AI

- **Languages:** TypeScript/JavaScript, **Python** and **Java** today. Languages
  are selected in config (`languages: [...]`) via a pluggable analyzer registry —
  Go and Rust are on the roadmap and slot in without changing the core.
- **AI is optional and off by default.** The deterministic core needs no LLM.
  Opt in with `axiomap init --ai`; the API key is read from an env var (never
  stored), and `axiomap explain --dry-run` shows exactly what would be sent.

## Packages

AxioMap is a pnpm monorepo. The deterministic core is language- and
AI-agnostic; analyzers and integrations plug in around it.

| Package                         | Role                                                       |
| ------------------------------- | ---------------------------------------------------------- |
| `@axiomap/core`                 | Deterministic engine: config, graph, policies, scoring, reports. |
| `@axiomap/cli`                  | The `axiomap` command-line interface.                      |
| `@axiomap/analyzer-typescript`  | TypeScript/JavaScript import analysis.                     |
| `@axiomap/analyzer-python`      | Python import analysis.                                    |
| `@axiomap/analyzer-java`        | Java import analysis.                                      |
| `@axiomap/ai`                   | Optional, opt-in AI explanations (off by default).         |
| `@axiomap/mcp-server`           | MCP server (`axiomap-mcp`) for AI clients.                 |
| `@axiomap/github-action`        | Composite action running `axiomap check` in CI.           |

Adding a language is a self-contained new analyzer package — see
[CONTRIBUTING.md](./CONTRIBUTING.md#adding-a-language-analyzer).

## Documentation

- [Configuration](./docs/configuration.md)
- [CLI reference](./docs/cli.md)
- [Scoring model](./docs/scoring.md)
- [Optional AI](./docs/ai.md)
- [Internal architecture](./docs/architecture.md)
- [GitHub Action](./docs/github-action.md)
- [MCP server](./docs/mcp.md)
- [Contributing](./CONTRIBUTING.md)

## Example

[`examples/typescript-service`](./examples/typescript-service) is a runnable demo
with an intentional boundary violation and an untested critical path — run
`axiomap scan` / `axiomap check` there to see AxioMap in action.

## Use it in CI

```yaml
# .github/workflows/axiomap.yml
name: AxioMap
on: [push, pull_request]
jobs:
  axiomap:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npx axiomap check
```

## Development

Requires Node.js >= 20 and pnpm >= 9.

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm build && pnpm test
pnpm axiomap --help
```

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## Philosophy

AxioMap works without AI by default. LLM integrations are optional, explicit and
disabled by default. The deterministic core keeps outputs stable and
snapshot-testable, so the tool is something you can trust in a critical repo.

## License

[MIT](./LICENSE) © AxioMap contributors
