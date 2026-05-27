# AxioMap GitHub Action

Run AxioMap architecture checks in CI. This composite action installs the
AxioMap CLI and runs `axiomap check` (or another command), failing the job on
error-level findings or a health score below your threshold.

## Usage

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
          fetch-depth: 0
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - uses: axiomap/axiomap/packages/github-action@v0.1.0
        with:
          fail-below: '80'
```

## Inputs

| Input               | Default     | Description                                                  |
| ------------------- | ----------- | ------------------------------------------------------------ |
| `command`           | `check`     | AxioMap command to run (`check`, `scan`).                   |
| `config`            | _(auto)_    | Path to the AxioMap config file.                            |
| `fail-below`        | _(config)_  | Fail when the health score is below this value (`check`).    |
| `package`           | `axiomap`  | npm package providing the AxioMap CLI.                      |
| `version`           | `latest`    | Version of the AxioMap CLI to install.                      |
| `working-directory` | `.`         | Directory to run AxioMap in.                                |

## Exit codes

`axiomap check` exits `1` when there are error-level findings or the health
score is below the threshold, which fails the workflow. Configuration or
operational errors exit `2`.

> PR comments are on the roadmap (v0.2). This action runs the check and reports
> results through the job status and logs.
