export interface ConfigTemplateOptions {
  name: string;
  packageManager?: string;
  buildCommand?: string;
  testCommand?: string;
  lintCommand?: string;
  /** Emit a smaller config without the optional architecture/critical sections. */
  minimal?: boolean;
}

/**
 * Renders a commented `.axiomap/config.yml` template. Hand-written (rather
 * than serialized) so the generated file is friendly and self-documenting.
 */
export function renderConfigTemplate(options: ConfigTemplateOptions): string {
  const pm = options.packageManager ?? 'pnpm';
  const build = options.buildCommand ?? `${pm} build`;
  const test = options.testCommand ?? `${pm} test`;
  const lint = options.lintCommand ?? `${pm} lint`;

  const header = `# AxioMap configuration
# Docs: https://github.com/axiomap/axiomap/blob/main/docs/configuration.md
project:
  name: ${options.name}
  root: .

include:
  - "src/**/*.ts"
  - "src/**/*.tsx"
  - "src/**/*.js"
  - "src/**/*.jsx"

exclude:
  - "**/*.d.ts"
  - "**/*.generated.ts"
  - "**/node_modules/**"
  - "**/dist/**"
  - "**/coverage/**"
`;

  if (options.minimal) {
    return `${header}
scoring:
  failBelow: 70

agent:
  instructions:
    packageManager: "${pm}"
    buildCommand: "${build}"
    testCommand: "${test}"
    lintCommand: "${lint}"

output:
  reportsDir: .axiomap/reports
  format:
    - markdown
    - json
`;
  }

  return `${header}
# Group files into named modules to get per-module metrics and clearer reports.
modules:
  - name: domain
    path: src/domain
    tags: [core, pure]
  - name: application
    path: src/application
    tags: [use-cases]
  - name: infrastructure
    path: src/infrastructure
    tags: [io]
  - name: http
    path: src/http
    tags: [adapter]

# Forbid imports that cross architectural boundaries.
architecture:
  boundaries:
    - id: domain-must-not-import-infrastructure
      description: Domain cannot import infrastructure or HTTP adapters
      from: src/domain/**
      cannotImport:
        - src/infrastructure/**
        - src/http/**
      severity: error

cycles:
  enabled: true
  severity: warning
  maxAllowed: 0

# Mark high-stakes paths so AxioMap warns when they lack tests.
criticalPaths:
  - path: src/payments/**
    reason: Payment processing
  - path: src/auth/**
    reason: Authentication and session management

tests:
  patterns:
    - "**/*.test.ts"
    - "**/*.spec.ts"
    - "tests/**/*.ts"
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
    packageManager: "${pm}"
    buildCommand: "${build}"
    testCommand: "${test}"
    lintCommand: "${lint}"

output:
  reportsDir: .axiomap/reports
  format:
    - markdown
    - json
`;
}
