# Configuration

AxioMap reads `.axiomap/config.yml` (also accepted: `.axiomap/config.yaml`,
`axiomap.config.yml`, `axiomap.config.yaml`). Generate one with
`axiomap init`.

All paths are normalized to POSIX (`/`) internally, so the same config works on
Windows, Linux and macOS.

## Full example

```yaml
project:
  name: my-service
  description: Example TypeScript service
  root: .

# Enabled language analyzers. Available today: typescript, python, java
# (javascript shares the typescript analyzer). Go/Rust are on the roadmap; an
# unavailable language fails with a clear error.
languages:
  - typescript

include:
  - "src/**/*.ts"
  - "src/**/*.tsx"

exclude:
  - "**/*.d.ts"
  - "**/node_modules/**"
  - "**/dist/**"

language:
  typescript:
    tsconfig: tsconfig.json
    aliases:
      "@/*": "src/*"

modules:
  - name: domain
    path: src/domain
    tags: [core, pure]
  - name: http
    path: src/http
    tags: [adapter]

architecture:
  boundaries:
    - id: domain-must-not-import-http
      description: Domain cannot import the HTTP layer
      from: src/domain/**
      cannotImport:
        - src/http/**
      severity: error # info | warning | error

cycles:
  enabled: true
  severity: warning
  maxAllowed: 0

criticalPaths:
  - path: src/payments/**
    reason: Payment processing

tests:
  patterns:
    - "**/*.test.ts"
    - "**/*.spec.ts"
  requireTestsForCriticalPaths: true

scoring:
  failBelow: 70
  weights:
    boundaryViolations: 35
    cycles: 20
    criticalFilesWithoutTests: 20
    highCoupling: 15
    missingAgentContext: 10

agent:
  generate:
    agentsMd: true
    copilotInstructions: true
    codebaseMap: true
    architectureMd: true
  instructions:
    packageManager: pnpm
    buildCommand: pnpm build
    testCommand: pnpm test
    lintCommand: pnpm lint

output:
  reportsDir: .axiomap/reports
  format:
    - markdown
    - json

# Optional, opt-in AI (disabled by default). See docs/ai.md.
ai:
  enabled: false
  provider: anthropic # anthropic | openai | local
  apiKeyEnv: ANTHROPIC_API_KEY # key is read from this env var, never stored
```

## Fields

| Field                  | Required | Default                              | Description                                              |
| ---------------------- | -------- | ------------------------------------ | -------------------------------------------------------- |
| `project.name`         | yes      | —                                    | Project name shown in reports.                           |
| `project.root`         | no       | `.`                                  | Root analyzed, relative to the working directory.        |
| `languages`            | no       | `[typescript]`                       | Enabled analyzers: `typescript`, `python`, `java`.       |
| `include`              | no       | `src/**/*.{ts,tsx,js,jsx}`           | Glob patterns of files to analyze.                       |
| `exclude`              | no       | sensible defaults                    | Glob patterns to skip (merged with always-on ignores).   |
| `language.typescript.aliases` | no | `{}`                                | tsconfig-style import aliases, e.g. `"@/*": "src/*"`.    |
| `modules[]`            | no       | auto-detected                        | Named module paths for per-module metrics. When omitted (or matching nothing) they are auto-detected from the folder structure. |
| `architecture.boundaries[]` | no  | `[]`                                 | Forbidden cross-layer imports.                           |
| `cycles`               | no       | enabled, warning, maxAllowed 0       | Circular dependency policy.                              |
| `criticalPaths[]`      | no       | `[]`                                 | High-stakes paths that should have tests.                |
| `tests.patterns`       | no       | test glob defaults                   | How test files are recognized.                           |
| `scoring.failBelow`    | no       | `70`                                 | `check` fails below this health score.                   |
| `scoring.weights`      | no       | see example                          | Max penalty per category (see [scoring](./scoring.md)).  |
| `agent.generate.*`     | no       | all `true`                           | Which agent-context files to generate.                   |
| `ai`                   | no       | disabled                             | Optional, opt-in AI (off by default). See [ai](./ai.md). |
| `output.reportsDir`    | no       | `.axiomap/reports`                  | Where `scan` writes reports.                             |
| `output.format`        | no       | `[markdown, json]`                   | Report formats to write.                                 |

Invalid configuration fails with a human-readable error pointing at the
offending field.

## Always-on ignores

Regardless of `exclude`, AxioMap never scans: `.git`, `node_modules`, `dist`,
`build`, `coverage`, `.env`/`.env.*`, `*.pem`, `*.key` and `secrets/**`. It also
honors the repository's root `.gitignore`.
