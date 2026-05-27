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

- ⚡ **One-command setup** — `axiomap init` detects languages, **auto-detects modules**, analyzes, and generates everything in one step
- 🗺️ **Dependency graph** for TypeScript / JavaScript, **Python** and **Java** (imports, re-exports, dynamic, type-only)
- 🏗️ **Monorepo-aware** — finds code in subprojects (`web-ui/`, `service/`), detects languages **and tsconfig path aliases** (`@/*`) recursively
- 🧩 **Auto-detected modules** with inferred roles (HTTP adapter / business logic / data access / domain) and instability
- 🧰 **Stack detection** — recognizes Spring, LangChain4j, JPA, React, Django, … from your dependencies
- 🚧 **Architecture boundary** checks + 🔄 **circular dependency** detection (Tarjan SCC)
- 🎯 **Critical-path** test-gap and **high-coupling** detection
- 📊 Deterministic **architecture health score** and **PR risk score**
- 🤖 Generates **`AGENTS.md`**, `CODEBASE_MAP.md`, `ARCHITECTURE.md` (a real spec) and Copilot instructions
- 🧠 **Optional AI** — rewrites every doc (one call per file, **in parallel with a progress bar**) and explains findings (opt-in, your key)
- ✅ CI-friendly **`check`**, a **GitHub Action**, and an **MCP server** for AI clients

## Quickstart

```bash
# in your repository — one command sets up AND generates everything
npx axiomap init     # → config + reports + AGENTS.md + CODEBASE_MAP.md + ARCHITECTURE.md
npx axiomap check    # CI gate — exits non-zero on violations
```

`init` asks whether to enable AI (and the provider). Add `--no-generate` to only
write the config, or `-y` for non-interactive defaults.

Example `init` output:

```text
✓ Created .axiomap/config.yml (languages: java)

Analyzed 45 file(s), 8 module(s) — health 100/100 (A).
✓ Generated:
- AGENTS.md
- .github/copilot-instructions.md
- CODEBASE_MAP.md
- ARCHITECTURE.md
- .axiomap/reports/latest.md
- .axiomap/reports/latest.json
```

## What you get

A real **architecture map** — every module with its role, dependents (`In`),
dependencies (`Out`) and **instability** `I = Out / (In + Out)`:

| Module       | Role               | Files | In  | Out | I    |
| ------------ | ------------------ | ----: | --: | --: | ---- |
| `api`        | HTTP / API adapter |     7 |   0 |  18 | 1.00 |
| `service`    | Business logic     |    13 |   8 |  25 | 0.76 |
| `repository` | Data access        |     8 |  18 |   9 | 0.33 |
| `model`      | Domain / data model |    9 |  27 |   0 | 0.00 |

> Healthy dependencies flow from unstable (`api`, I=1.0) to stable (`model`,
> I=0.0). Modules are auto-detected from your folder structure — no config needed.

Plus `CODEBASE_MAP.md`, a spec-style `ARCHITECTURE.md`, `AGENTS.md`, JSON/Markdown
reports, change-impact hotspots (most-depended-upon files), cycles and external
dependencies.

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
| `axiomap init`          | Set up config, analyze, and generate reports + docs (one step). |
| `axiomap scan`          | Analyze the repo; write Markdown/JSON reports.              |
| `axiomap check`         | CI mode; exit `1` on error findings or low health.          |
| `axiomap map`           | Generate `CODEBASE_MAP.md` and `ARCHITECTURE.md`.           |
| `axiomap agent-context` | Generate `AGENTS.md` / Copilot instructions / codebase map. |
| `axiomap diff`          | Score the architectural risk of a git diff.                 |
| `axiomap explain`       | Explain findings via the **optional** AI integration.       |

See [docs/cli.md](./docs/cli.md) for flags and exit codes.

## Languages

Today: **TypeScript/JavaScript, Python and Java**. `init` auto-detects them
**recursively** (so monorepos with code in subprojects — e.g. a Next.js
`web-ui/` next to a Java `service/` — are picked up), reading
`tsconfig.json`/`package.json`, `pyproject.toml`/`requirements.txt` and
`pom.xml`/`build.gradle`, and importing any tsconfig `paths` aliases so `@/...`
imports resolve. You can also select languages explicitly:

```yaml
# .axiomap/config.yml
languages:
  - typescript # also analyzes JavaScript
  - python
  - java
```

```bash
axiomap init --language ts,python   # override detection
```

Languages plug in via an analyzer registry, so **Go and Rust** (on the roadmap)
slot in without changing the analysis core.

## AI explanations (optional)

AxioMap is fully deterministic and **needs no AI** — the core never calls an
LLM. Everything above (modules, instability, hotspots, the docs) is computed
deterministically. The AI integration is **opt-in and off by default**.

When enabled, `axiomap explain` turns the analysis into a human explanation, and
`axiomap init --ai` **rewrites `AGENTS.md`, `CODEBASE_MAP.md` and `ARCHITECTURE.md`
with the model** — one call per file, **generated concurrently with a live
progress bar per file** — grounded on the deterministic baseline so facts are
preserved, and adds a natural-language `OVERVIEW.md`. If a call fails (e.g. no
key), that file keeps its deterministic version. AI requests send only the
**analysis summary (findings, metrics, modules) — never your source code**.

### 1. Enable it

```bash
axiomap init --ai --ai-provider openai   # or: anthropic | local
```

This writes an `ai` block to your config. The **API key is read from an
environment variable** (named by `apiKeyEnv`) and is **never stored** in config:

```yaml
ai:
  enabled: true
  provider: openai # anthropic | openai | local
  apiKeyEnv: OPENAI_API_KEY
  model: gpt-4o-mini # optional; provider default otherwise
  # baseUrl: http://localhost:11434/v1   # for provider: local (Ollama, etc.)
```

### 2. Set your key (same shell session)

```bash
export OPENAI_API_KEY=sk-...        # bash/zsh
$env:OPENAI_API_KEY = "sk-..."      # PowerShell
```

### 3. Run

```bash
axiomap explain              # explain the current findings
axiomap explain --summary    # summarize the architecture (great for onboarding)
axiomap explain --redact     # replace file paths with placeholders before sending
axiomap explain --dry-run    # print EXACTLY what would be sent — no API call, no key
```

### Providers

| Provider    | Endpoint                                   | Key env (default)   |
| ----------- | ------------------------------------------ | ------------------- |
| `anthropic` | Anthropic Messages API                     | `ANTHROPIC_API_KEY` |
| `openai`    | OpenAI Chat Completions                    | `OPENAI_API_KEY`    |
| `local`     | OpenAI-compatible `baseUrl` (e.g. Ollama)  | _none required_     |

### Privacy

- No source code is sent — only the analysis summary.
- `--redact` replaces file paths with `path#N` placeholders.
- `--dry-run` prints the exact payload first.
- `provider: local` keeps everything on your machine.

Full details: [docs/ai.md](./docs/ai.md).

## Use with AI clients (MCP)

Expose AxioMap's intelligence to MCP clients (Claude Desktop, Cursor, …) via the
`axiomap-mcp` server over stdio. It offers six tools: `get_codebase_map`,
`get_module_dependencies`, `get_architecture_violations`, `get_critical_files`,
`get_pr_risk_score` and `get_agent_instructions`. See [docs/mcp.md](./docs/mcp.md).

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
