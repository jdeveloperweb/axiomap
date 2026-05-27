# GitHub Action

AxioMap runs in CI to keep architecture rules enforced on every push and pull
request. There are two ways to use it.

## Option 1 — run the CLI directly (recommended)

The simplest, most transparent setup: install the CLI and run `check`.

```yaml
name: AxioMap
on:
  pull_request:
  push:
    branches: [main]

jobs:
  axiomap:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # needed for `axiomap diff`

      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - run: npm install -g axiomap
      - run: axiomap check
```

`axiomap check` exits:

- `0` — no error-level findings and health at/above the threshold;
- `1` — error-level findings or health below the threshold (fails the job);
- `2` — configuration or operational error.

## Option 2 — use the composite action

```yaml
- uses: axiomap/axiomap/packages/github-action@v0.1.0
  with:
    fail-below: '80'
```

See [`packages/github-action/README.md`](../packages/github-action/README.md) for
all inputs.

## Using pnpm

If your repository uses pnpm:

```yaml
- uses: pnpm/action-setup@v4
  with:
    version: 9
- uses: actions/setup-node@v4
  with:
    node-version: 20
    cache: pnpm
- run: pnpm install --frozen-lockfile
- run: pnpm dlx axiomap check
```

## Roadmap

PR comments summarizing risk and findings are planned for v0.2. Today the action
reports through the job status and logs.
