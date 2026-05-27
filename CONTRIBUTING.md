# Contributing to AxioMap

Thanks for your interest in improving AxioMap! This guide covers everything you
need: setup, the development workflow, commit/branch conventions, and how to
extend AxioMap (e.g. add a new language analyzer).

By participating you agree to keep interactions respectful and constructive.

## Prerequisites

- **Node.js >= 20**
- **pnpm >= 9** (`corepack enable` or `npm i -g pnpm`)
- **git**

## Setup

```bash
git clone https://github.com/<you>/axiomap.git
cd axiomap
pnpm install
pnpm build
pnpm test
```

## Useful commands

| Command          | Purpose                                   |
| ---------------- | ----------------------------------------- |
| `pnpm typecheck` | Type-check the whole workspace.           |
| `pnpm lint`      | Lint with ESLint.                         |
| `pnpm build`     | Build all packages with tsup.             |
| `pnpm test`      | Run the Vitest suite.                     |
| `pnpm test -u`   | Update snapshots (intentionally).         |
| `pnpm axiomap …` | Run the CLI from source.                  |

## Project structure

See [`docs/architecture.md`](./docs/architecture.md). In short:

- `@axiomap/core` — the deterministic engine (config, graph, policies, scoring,
  reports). It depends on **no** analyzer and makes **no** network calls.
- `@axiomap/analyzer-*` — per-language import analyzers, injected into the core
  via the `AnalyzeFn` seam.
- `@axiomap/cli`, `@axiomap/mcp-server` — thin apps that wire analyzers into the
  core. `@axiomap/ai` is optional and loaded only when AI is enabled.

## Development workflow

1. **Fork** the repo and create a feature branch (see naming below).
2. Make your change, keeping commits focused.
3. Add or update **tests** for what you changed.
4. Run the **full gate** locally (see below) until it is green.
5. Push and open a **pull request** with a clear description.

### Branch naming

Use a `type/short-description` slug, matching the commit type:

```
feat/python-analyzer
fix/glob-cwd-windows
docs/contributing-guide
refactor/policy-engine
```

### Commit messages — Conventional Commits

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <short summary>

[optional body explaining what and why]

[optional footer: BREAKING CHANGE: …, Closes #123]
```

**Types:** `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `build`, `ci`,
`chore`.

**Scopes** (optional, use the package/area): `core`, `cli`, `analyzer-ts`,
`analyzer-python`, `analyzer-java`, `ai`, `mcp`, `action`, `config`, `docs`.

Examples:

```
feat(analyzer-python): resolve `from . import sub` to submodule files
fix(core): pass POSIX cwd to fast-glob so Windows paths match
docs(readme): add packages table
test(scoring): cover per-category penalty caps
```

Keep the summary in the imperative mood, ≤ 72 chars, no trailing period.

### Pull request checklist

- [ ] `pnpm typecheck && pnpm lint && pnpm build && pnpm test` all pass.
- [ ] New behavior has tests (and snapshots updated intentionally).
- [ ] Docs updated (`docs/`, `README.md`, `CHANGELOG.md` under _Unreleased_).
- [ ] Commits follow Conventional Commits; the branch is rebased on `main`.
- [ ] No new dependency without justification; no network/LLM in the core.

## The full gate

Run this before every push — CI runs the same:

```bash
pnpm typecheck && pnpm lint && pnpm build && pnpm test
```

AxioMap dogfoods its own rules: run `pnpm axiomap check` to validate the
architecture of your branch.

## Coding guidelines

- **Keep the core deterministic.** No network, no LLM, no wall-clock reliance
  (inject `generatedAt`). AI lives only in `@axiomap/ai`, loaded on demand.
- **Separate IO from logic.** Prefer pure functions; pass file readers / git
  runners in so logic is testable without the filesystem.
- **Test what you add.** Unit-test pure logic; cover end-to-end behavior with
  fixtures or temp repos (`@axiomap/test-utils`).
- **Stable outputs.** Generated documents are timestamp-free and snapshot-tested.
- **Cross-platform.** Paths are POSIX-normalized internally; pass POSIX-style
  `cwd` to globbing utilities (an absolute Windows path silently matches nothing).
- **Friendly errors.** Throw `AxioMapError` with a stable `code`; the CLI renders
  it without a stack trace unless `--verbose`.
- **Types.** `strict` TypeScript, `import type` for type-only imports, avoid `any`.

## Adding a language analyzer

This is the most common extension and is fully self-contained — the core,
graph, policies, scoring and reports do not change.

1. **Create the package** `packages/analyzer-<lang>/` mirroring
   `analyzer-python` (`package.json`, `tsconfig.json`, `tsup.config.ts`).
   Depend on `@axiomap/core`.
2. **Parse imports** — `import-parser.ts`: turn source text into raw import
   records (no resolution yet).
3. **Resolve specifiers** — `resolver.ts`: map each specifier to an internal
   repo-relative file path, or report it as external.
4. **Analyze** — `<lang>-analyzer.ts`: read each file, parse, resolve, and emit
   `ImportEdge[]`; aggregate `externalDependencies`. Accept an injectable
   `readFile` for tests.
5. **Export a descriptor** — `analyzer.ts`:

   ```ts
   import type { LanguageAnalyzer } from '@axiomap/core';
   export const <lang>Analyzer: LanguageAnalyzer = {
     id: '<lang>',
     extensions: ['.ext'],
     analyze: (files, options) => analyze<Lang>Files(files, options),
   };
   ```

6. **Register it** in the app registries:
   `packages/cli/src/language-registry.ts` **and**
   `packages/mcp-server/src/language-registry.ts`; add the package to each
   app's `dependencies`.
7. **Wire dev tooling**: add the package to the `paths` in root `tsconfig.json`
   and the `alias` in `vitest.config.ts`; map extensions in
   `packages/core/src/scanner/classify.ts` (`detectLanguage`) and add include
   globs in `packages/core/src/config/template.ts`. Add a marker file to
   `init` detection in `packages/cli/src/commands/init.ts`.
8. **Test** parser, resolver and analyzer; verify end-to-end with
   `axiomap init --language <lang>` then `axiomap scan`.
9. **Document** the new language in `README.md`, `docs/configuration.md` and
   `CHANGELOG.md`, including any honest limitations.

## Adding a policy rule

Implement the `PolicyRule` interface in `packages/core/src/policy/`, register it
in `policy-engine.ts`, give it a stable `ruleId` in `RULE_IDS`, wire its weight
into scoring if relevant, and add tests. Every finding must carry `severity`,
`category` and `evidence`.

## Good first contributions

- **New language analyzers** — **Go** and **Rust** are the next planned
  languages (see [Adding a language analyzer](#adding-a-language-analyzer)).
- **Stack detection** — extend the dependency→technology map in
  `packages/core/src/analysis/stack.ts` with more frameworks/libraries.
- **More policy rules** — e.g. layering heuristics (controller → service →
  repository → model) that suggest boundaries automatically.
- **Module detection** — refine `detectModules` heuristics for unusual layouts.

Open an issue describing the change first if it's non-trivial, so we can align
on the approach before you invest time.

## Releasing

Maintainers cut releases from `main`. Keep the **Unreleased** section of
`CHANGELOG.md` up to date in your PRs so release notes write themselves.
