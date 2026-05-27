# Internal architecture

AxioMap is a pnpm monorepo. The core is deterministic and IO-light; the CLI
and integrations are thin wrappers.

```text
@axiomap/cli ──┐
                ├──> @axiomap/core ──> (config, scanner, graph, policy, scoring, report, git)
@axiomap/mcp-server ──┘        ▲
                                │
@axiomap/analyzer-typescript ──┘  (injected as an AnalyzeFn — no reverse dependency)
```

## Packages

- **`@axiomap/core`** — the deterministic engine: config loading/validation,
  file discovery, dependency graph + Tarjan cycle detection, the policy engine,
  scoring, and all report/document renderers. No dependency on the analyzer.
- **`@axiomap/analyzer-typescript`** — extracts and resolves import/export
  edges with the TypeScript parser. Depends on core for shared types.
- **`@axiomap/cli`** — the `axiomap` command. Wires config → analyzer →
  `runAnalysis` → reports/generators.
- **`@axiomap/mcp-server`** — exposes core data as MCP tools over stdio.
- **`@axiomap/github-action`** — composite action running `axiomap check`.
- **`@axiomap/test-utils`** — internal test helpers (temp repos, fixtures).

## Key seam: `runAnalysis`

The core orchestrator `runAnalysis` accepts the analyzer as an injected
`AnalyzeFn`. This keeps the core free of a dependency on the analyzer package
(which depends on the core), avoids a cycle, and makes the pipeline trivially
testable with a fake analyzer.

Pipeline: `discoverFiles → analyze (imports) → buildGraph → detectCycles →
buildModules → runPolicies → calculateArchitectureHealth → snapshot`.

## Principles

1. **Deterministic core** — no LLM, no network. The only non-deterministic
   field is `generatedAt`, which is injectable for stable snapshots.
2. **Separation of IO and logic** — analysis is pure functions over data;
   filesystem/git access lives at the edges.
3. **Explainability** — every finding carries rule id, severity and evidence.
4. **Stable outputs** — generated docs are timestamp-free and snapshot-tested.
5. **Local-first & safe** — never reads outside the configured root; never runs
   project code; redacts/ignores secrets by default.
