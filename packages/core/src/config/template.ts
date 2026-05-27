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
  /** tsconfig-style import aliases (e.g. `{ "@/*": "web-ui/src/*" }`). */
  tsAliases?: Record<string, string>;
  /** Emit a smaller config without the optional architecture/critical sections. */
  minimal?: boolean;
}

const DEFAULT_API_KEY_ENV: Record<ConfigTemplateAi['provider'], string> = {
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  local: 'AXIOMAP_AI_KEY',
};

/**
 * Default include globs per language. Layout-agnostic (`**` rather than
 * `src/**`) so code in monorepos / subprojects (e.g. `web-ui/`, `service/`) is
 * found; heavy/build directories are excluded by config + always-on ignores.
 */
const INCLUDE_BY_LANGUAGE: Record<string, string[]> = {
  typescript: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
  javascript: ['**/*.js', '**/*.jsx'],
  python: ['**/*.py'],
  go: ['**/*.go'],
  rust: ['**/*.rs'],
  java: ['**/*.java'],
};

/** Extra exclude globs per language (e.g. virtualenvs, vendored deps). */
const EXCLUDE_BY_LANGUAGE: Record<string, string[]> = {
  python: ['**/.venv/**', '**/venv/**', '**/__pycache__/**'],
  go: ['**/vendor/**'],
};

/** Test file patterns per language (combined with built-in detection). */
const TEST_PATTERNS_BY_LANGUAGE: Record<string, string[]> = {
  typescript: ['**/*.test.ts', '**/*.test.tsx', '**/*.spec.ts', 'tests/**/*.ts'],
  javascript: ['**/*.test.js', '**/*.spec.js'],
  python: ['**/test_*.py', '**/*_test.py', 'tests/**/*.py'],
  java: ['src/test/**/*.java', '**/*Test.java', '**/*Tests.java'],
  go: ['**/*_test.go'],
  rust: ['**/tests/**/*.rs'],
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
    '**/*.ts',
    '**/*.tsx',
  ])
    .map((g) => `  - "${g}"`)
    .join('\n');
  const excludeYaml = [
    '**/*.d.ts',
    '**/*.generated.ts',
    '**/node_modules/**',
    '**/dist/**',
    '**/build/**',
    '**/out/**',
    '**/.next/**',
    '**/target/**',
    '**/coverage/**',
    ...globsForLanguages(languages, EXCLUDE_BY_LANGUAGE, []),
  ]
    .map((g) => `  - "${g}"`)
    .join('\n');
  const testPatternsYaml = globsForLanguages(languages, TEST_PATTERNS_BY_LANGUAGE, [
    '**/*.test.ts',
    '**/*.spec.ts',
  ])
    .map((g) => `    - "${g}"`)
    .join('\n');

  const aliasEntries = Object.entries(options.tsAliases ?? {});
  const languageBlock =
    aliasEntries.length > 0
      ? `\n# Import aliases detected from tsconfig (so \`@/...\` imports resolve).\nlanguage:\n  typescript:\n    aliases:\n${aliasEntries
          .map(([key, value]) => `      "${key}": "${value}"`)
          .join('\n')}\n`
      : '';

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
${languageBlock}`;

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
# Modules are auto-detected from your folder structure when not configured.
# Uncomment to name them explicitly (the names appear in reports):
# modules:
#   - name: domain
#     path: src/domain
#     tags: [core, pure]
#   - name: http
#     path: src/http
#     tags: [adapter]

# Forbid imports that cross architectural boundaries. Use the (auto-detected)
# module folder names you see in \`axiomap scan\`. Example:
# architecture:
#   boundaries:
#     - id: model-must-not-import-service
#       description: Entities must not depend on services
#       from: "**/model/**"
#       cannotImport:
#         - "**/service/**"
#         - "**/api/**"
#       severity: error

cycles:
  enabled: true
  severity: warning
  maxAllowed: 0

# Mark high-stakes paths so AxioMap warns when they lack tests. Example:
# criticalPaths:
#   - path: "**/payment/**"
#     reason: Payment processing

tests:
  patterns:
${testPatternsYaml}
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
