export interface ConfigTemplateAi {
  enabled: boolean;
  provider: 'anthropic' | 'openai' | 'local';
}

export interface ConfigTemplateOptions {
  name: string;
  packageManager?: string;
  buildCommand?: string;
  testCommand?: string;
  lintCommand?: string;
  /** Enabled language analyzers (default: ["typescript"]). */
  languages?: string[];
  /** Optional AI block. When omitted, a disabled block is emitted for discovery. */
  ai?: ConfigTemplateAi;
  /** Emit a smaller config without the optional architecture/critical sections. */
  minimal?: boolean;
}

const DEFAULT_API_KEY_ENV: Record<ConfigTemplateAi['provider'], string> = {
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  local: 'AXIOMAP_AI_KEY',
};

/** Default include globs per language, used to scaffold a usable config. */
const INCLUDE_BY_LANGUAGE: Record<string, string[]> = {
  typescript: ['src/**/*.ts', 'src/**/*.tsx', 'src/**/*.js', 'src/**/*.jsx'],
  javascript: ['src/**/*.js', 'src/**/*.jsx'],
  python: ['**/*.py'],
  go: ['**/*.go'],
  rust: ['src/**/*.rs'],
  java: ['src/**/*.java'],
};

/** Extra exclude globs per language (e.g. virtualenvs, vendored deps). */
const EXCLUDE_BY_LANGUAGE: Record<string, string[]> = {
  python: ['**/.venv/**', '**/venv/**', '**/__pycache__/**'],
  go: ['**/vendor/**'],
};

/** Collects unique globs for the enabled languages, falling back when none match. */
function globsForLanguages(
  languages: readonly string[],
  map: Record<string, string[]>,
  fallback: string[],
): string[] {
  const out: string[] = [];
  for (const language of languages) {
    for (const glob of map[language] ?? []) {
      if (!out.includes(glob)) out.push(glob);
    }
  }
  return out.length > 0 ? out : fallback;
}

/**
 * Renders a commented `.axiomap/config.yml` template. Hand-written (rather than
 * serialized) so the generated file is friendly and self-documenting.
 */
export function renderConfigTemplate(options: ConfigTemplateOptions): string {
  const pm = options.packageManager ?? 'pnpm';
  const build = options.buildCommand ?? `${pm} build`;
  const test = options.testCommand ?? `${pm} test`;
  const lint = options.lintCommand ?? `${pm} lint`;
  const languages = options.languages ?? ['typescript'];
  const languagesYaml = languages.map((l) => `  - ${l}`).join('\n');
  const includeYaml = globsForLanguages(languages, INCLUDE_BY_LANGUAGE, [
    'src/**/*.ts',
    'src/**/*.tsx',
  ])
    .map((g) => `  - "${g}"`)
    .join('\n');
  const excludeYaml = [
    '**/*.d.ts',
    '**/*.generated.ts',
    '**/node_modules/**',
    '**/dist/**',
    '**/coverage/**',
    ...globsForLanguages(languages, EXCLUDE_BY_LANGUAGE, []),
  ]
    .map((g) => `  - "${g}"`)
    .join('\n');

  const header = `# AxioMap configuration
# Docs: https://github.com/axiomap/axiomap/blob/main/docs/configuration.md
project:
  name: ${options.name}
  root: .

# Enabled language analyzers (more languages are on the roadmap).
languages:
${languagesYaml}

include:
${includeYaml}

exclude:
${excludeYaml}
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
${renderAiBlock(options.ai)}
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
${renderAiBlock(options.ai)}
output:
  reportsDir: .axiomap/reports
  format:
    - markdown
    - json
`;
}

/**
 * Renders the optional AI block. Disabled by default (and shown commented so
 * users can discover it). The API key is read from an env var, never stored.
 */
function renderAiBlock(ai: ConfigTemplateAi | undefined): string {
  if (ai?.enabled) {
    const apiKeyEnv = DEFAULT_API_KEY_ENV[ai.provider];
    return `
# Optional AI explanations (opt-in). The API key is read from the env var below
# and is never stored in this file. The core analysis never requires AI.
ai:
  enabled: true
  provider: ${ai.provider}
  apiKeyEnv: ${apiKeyEnv}
  features:
    explainFindings: true
    summarizeArchitecture: true
`;
  }

  return `
# Optional AI explanations (opt-in, disabled by default). Uncomment and set
# \`enabled: true\` to use \`axiomap explain\`. The API key is read from the env
# var \`apiKeyEnv\` and is never stored in this file.
# ai:
#   enabled: true
#   provider: anthropic        # anthropic | openai | local
#   apiKeyEnv: ANTHROPIC_API_KEY
#   features:
#     explainFindings: true
#     summarizeArchitecture: true
`;
}
