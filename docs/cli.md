# CLI

```bash
axiomap <command> [options]
```

Global options: `--verbose` (diagnostics to stderr), `--no-color`, `--version`,
`--help`.

## Exit codes

| Code | Meaning                                                        |
| ---- | ------------------------------------------------------------- |
| `0`  | Success / no blocking findings.                               |
| `1`  | `check` found error-level issues or health below threshold.   |
| `2`  | Operational error (missing/invalid config, IO, git failure).  |

## `axiomap init`

Creates `.axiomap/config.yml` and the reports directory.

```bash
axiomap init [--config <path>] [--force] [--minimal]
```

- Detects the project name (from `package.json`) and package manager.
- Refuses to overwrite an existing config without `--force`.

## `axiomap scan`

Analyzes the repository, writes reports and prints a summary.

```bash
axiomap scan [--config <path>] [--json] [--output <file>] [--no-write]
```

- `--json` prints the JSON report to stdout instead of writing files.
- `--output <file>` writes the Markdown report to a specific path.
- `--no-write` skips writing report files.

## `axiomap check`

CI mode. Exits `1` on error-level findings or health below the threshold.

```bash
axiomap check [--config <path>] [--fail-below <score>] [--strict]
```

- `--fail-below <0-100>` overrides `scoring.failBelow`.
- `--strict` treats warnings as failures.

## `axiomap map`

Generates `CODEBASE_MAP.md` and `ARCHITECTURE.md`.

```bash
axiomap map [--config <path>] [--no-architecture]
```

## `axiomap agent-context`

Generates agent-context files (`AGENTS.md`, `.github/copilot-instructions.md`,
`CODEBASE_MAP.md`).

```bash
axiomap agent-context [--config <path>] [--target claude|copilot|cursor] [--all]
```

- With no flags, generation follows the `agent.generate` toggles in config.
- `--target` generates the files for a specific agent; `--all` generates them all.

## `axiomap diff`

Scores the architectural risk of changes between two git refs.

```bash
axiomap diff [--base <ref>] [--head <ref>] [--config <path>] [--json]
```

Defaults: `--base main`, `--head HEAD`. Requires a git repository.
