# Example: typescript-service

A small layered service used to demonstrate AxioMap. It **intentionally**
contains problems so the analysis has something to report:

- `src/domain/pricing.ts` imports the HTTP layer → **boundary violation** (error).
- `src/payments/processor.ts` is a critical path with **no related test**.

## Try it

From this directory (with the CLI built at the repo root):

```bash
# from the repo root
pnpm build

# then, in this folder
cd examples/typescript-service
node ../../packages/cli/dist/index.js scan
node ../../packages/cli/dist/index.js check   # exits 1 (boundary error)
```

Expected summary:

```text
Boundary violations: 1
Critical files without tests: 1
Architecture health: 77/100 (C)
```

## Generated artifacts

`AGENTS.md`, `CODEBASE_MAP.md` and `ARCHITECTURE.md` in this folder were produced
by `axiomap map` and `axiomap agent-context`. Reports written by `axiomap
scan` land in `.axiomap/reports/` (git-ignored).
