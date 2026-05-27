import { z } from 'zod';

/** Default include globs when the user does not specify any. */
export const DEFAULT_INCLUDE = [
  'src/**/*.ts',
  'src/**/*.tsx',
  'src/**/*.js',
  'src/**/*.jsx',
] as const;

/** Default exclude globs, merged with always-on sensitive ignores at scan time. */
export const DEFAULT_EXCLUDE = [
  '**/*.d.ts',
  '**/*.generated.ts',
  '**/node_modules/**',
  '**/dist/**',
  '**/build/**',
  '**/coverage/**',
  '**/.git/**',
] as const;

/** Default glob patterns used to classify a file as a test. */
export const DEFAULT_TEST_PATTERNS = [
  '**/*.test.ts',
  '**/*.test.tsx',
  '**/*.spec.ts',
  '**/*.spec.tsx',
  '**/__tests__/**',
  'tests/**/*.ts',
] as const;

export const severitySchema = z.enum(['info', 'warning', 'error']);

const projectSchema = z.object({
  name: z.string().min(1, 'project.name is required and must be non-empty'),
  description: z.string().optional(),
  root: z.string().default('.'),
});

const languageSchema = z
  .object({
    typescript: z
      .object({
        tsconfig: z.string().default('tsconfig.json'),
        aliases: z.record(z.string()).default({}),
      })
      .default({}),
  })
  .default({});

const moduleSchema = z.object({
  name: z.string().min(1),
  path: z.string().min(1),
  tags: z.array(z.string()).default([]),
});

const boundarySchema = z.object({
  id: z.string().min(1),
  description: z.string().optional(),
  from: z.string().min(1),
  cannotImport: z.array(z.string().min(1)).min(1),
  severity: severitySchema.default('error'),
});

const architectureSchema = z
  .object({
    boundaries: z.array(boundarySchema).default([]),
  })
  .default({});

const cyclesSchema = z
  .object({
    enabled: z.boolean().default(true),
    severity: severitySchema.default('warning'),
    maxAllowed: z.number().int().min(0).default(0),
  })
  .default({});

const criticalPathSchema = z.object({
  path: z.string().min(1),
  reason: z.string().default(''),
});

const testsSchema = z
  .object({
    patterns: z.array(z.string()).default([...DEFAULT_TEST_PATTERNS]),
    requireTestsForCriticalPaths: z.boolean().default(true),
  })
  .default({});

const scoringSchema = z
  .object({
    failBelow: z.number().int().min(0).max(100).default(70),
    weights: z
      .object({
        boundaryViolations: z.number().min(0).default(35),
        cycles: z.number().min(0).default(20),
        criticalFilesWithoutTests: z.number().min(0).default(20),
        highCoupling: z.number().min(0).default(15),
        missingAgentContext: z.number().min(0).default(10),
      })
      .default({}),
  })
  .default({});

const agentSchema = z
  .object({
    generate: z
      .object({
        agentsMd: z.boolean().default(true),
        copilotInstructions: z.boolean().default(true),
        codebaseMap: z.boolean().default(true),
        architectureMd: z.boolean().default(true),
      })
      .default({}),
    instructions: z
      .object({
        buildCommand: z.string().optional(),
        testCommand: z.string().optional(),
        lintCommand: z.string().optional(),
        packageManager: z.string().optional(),
      })
      .default({}),
  })
  .default({});

const outputSchema = z
  .object({
    reportsDir: z.string().default('.axiomap/reports'),
    format: z.array(z.enum(['markdown', 'json'])).default(['markdown', 'json']),
  })
  .default({});

/**
 * Optional, opt-in AI integration (ADR-001 / TDD §26.3). Disabled by default;
 * the deterministic core never depends on it. The API key is read from the
 * named environment variable — it is never stored in config.
 */
const aiSchema = z
  .object({
    enabled: z.boolean().default(false),
    provider: z.enum(['anthropic', 'openai', 'local']).default('anthropic'),
    model: z.string().optional(),
    /** Name of the env var holding the API key (the key itself is never stored). */
    apiKeyEnv: z.string().default('ANTHROPIC_API_KEY'),
    /** Base URL for `local`/OpenAI-compatible providers (e.g. Ollama). */
    baseUrl: z.string().optional(),
    features: z
      .object({
        explainFindings: z.boolean().default(true),
        summarizeArchitecture: z.boolean().default(true),
      })
      .default({}),
  })
  .default({});

/** Zod schema for `.axiomap/config.yml`. Applies defaults on parse. */
export const axioMapConfigSchema = z.object({
  project: projectSchema,
  /** Enabled language analyzers, selected from the registry (default: typescript). */
  languages: z.array(z.string().min(1)).min(1).default(['typescript']),
  include: z.array(z.string()).default([...DEFAULT_INCLUDE]),
  exclude: z.array(z.string()).default([...DEFAULT_EXCLUDE]),
  language: languageSchema,
  modules: z.array(moduleSchema).default([]),
  architecture: architectureSchema,
  cycles: cyclesSchema,
  criticalPaths: z.array(criticalPathSchema).default([]),
  tests: testsSchema,
  scoring: scoringSchema,
  agent: agentSchema,
  ai: aiSchema,
  output: outputSchema,
});

/** Fully-resolved configuration (defaults applied). */
export type AxioMapConfig = z.infer<typeof axioMapConfigSchema>;
export type BoundaryRuleConfig = z.infer<typeof boundarySchema>;
export type ModuleConfig = z.infer<typeof moduleSchema>;
export type CriticalPathConfig = z.infer<typeof criticalPathSchema>;
export type ScoringConfig = AxioMapConfig['scoring'];
export type AgentConfig = AxioMapConfig['agent'];
export type AiConfig = AxioMapConfig['ai'];
export type Severity = z.infer<typeof severitySchema>;

/**
 * Formats a {@link z.ZodError} into a multi-line, human-readable message
 * pointing at each offending config path.
 */
export function formatConfigIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : '(root)';
      return `  - ${path}: ${issue.message}`;
    })
    .join('\n');
}
