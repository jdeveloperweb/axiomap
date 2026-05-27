# AxioMap Report

## Summary

- **Project:** typescript-service
- **Languages:** typescript (9)
- **Files analyzed:** 9
- **Modules detected:** 5
- **Edges detected:** 13
- **Circular dependencies:** 0
- **Boundary violations:** 1
- **Critical files without tests:** 1
- **Architecture health:** 77/100 (C)
- **Generated at:** 2026-05-27T14:59:03.704Z

## Architecture Health

Score: **77/100** — Grade **C**

| Factor | Impact | Explanation |
| --- | --- | --- |
| Boundary violations | -10 | 1 error and 0 warning boundary violation(s). |
| Critical files without tests | -3 | 1 critical-path file(s) without related tests. |
| Missing agent context | -10 | Configured agent-context files are missing. |

## Key Findings

- **[error]** Architecture boundary violation: Domain cannot import HTTP or infrastructure layers
- **[warning]** Critical file without tests: src/payments/processor.ts is on a critical path (Payment processing) but has no related test.
- **[warning]** Missing agent context file: .github/copilot-instructions.md is enabled in configuration but does not exist.

## Dependency Graph Summary

- **Nodes:** 9
- **Edges:** 13
- **External packages:** 0

## Modules

| Module | Files | Inbound | Outbound | Instability |
| --- | --- | --- | --- | --- |
| application | 2 | 2 | 2 | 0.5 |
| domain | 3 | 6 | 1 | 0.14 |
| http | 2 | 1 | 3 | 0.75 |
| infrastructure | 1 | 1 | 1 | 0.5 |
| payments | 1 | 0 | 3 | 1 |

## Boundary Violations

- **[error]** Domain cannot import HTTP or infrastructure layers (`src/domain/pricing.ts`)

## Cycles

No circular dependencies. ✅

## Critical Files

- **[warning]** src/payments/processor.ts is on a critical path (Payment processing) but has no related test. (`src/payments/processor.ts`)

## Recommendations

- Add a unit or integration test that exercises this file before changing it.
- Invert the dependency or move the shared code to a lower-level module that both layers may depend on.
- Run `axiomap agent-context` to generate .github/copilot-instructions.md.

## Generated Context

Run `axiomap agent-context` to generate `AGENTS.md` and `CODEBASE_MAP.md` from this analysis.
