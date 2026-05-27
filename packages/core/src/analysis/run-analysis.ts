import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { AxioMapConfig } from '../config/schema.js';
import type { ScanResult } from '../domain/result.js';
import type {
  ExternalDependency,
  LanguageProfile,
  PackageManager,
  RepositoryMetrics,
  RepositorySnapshot,
  SourceFile,
} from '../domain/types.js';
import { buildGraph, GraphIndex } from '../graph/dependency-graph.js';
import { detectCycles } from '../graph/cycle-detector.js';
import { buildModules } from '../graph/graph-metrics.js';
import { runPolicies } from '../policy/policy-engine.js';
import { RULE_IDS, type AgentContextPresence, type PolicyRule } from '../policy/types.js';
import { calculateArchitectureHealth } from '../scoring/architecture-health.js';
import { discoverFiles } from '../scanner/file-discovery.js';

/** Result of running the TypeScript/JavaScript analyzer over discovered files. */
export interface AnalyzeResult {
  files: SourceFile[];
  externalDependencies: ExternalDependency[];
}

/**
 * Analyzer callback injected by the caller. Decoupling the analyzer keeps the
 * core free of a dependency on `@axiomap/analyzer-typescript` (which itself
 * depends on the core).
 */
export type AnalyzeFn = (
  files: SourceFile[],
  options: { aliases?: Record<string, string> },
) => AnalyzeResult;

export interface RunAnalysisOptions {
  rootPath: string;
  config: AxioMapConfig;
  analyze: AnalyzeFn;
  /** Presence of generated agent-context files, for the missing-context rule. */
  agentContext?: AgentContextPresence;
  /** Override the rule set (defaults to the built-in v0.1 rules). */
  rules?: readonly PolicyRule[];
  /** Whether to honor the repo `.gitignore`. Default true. */
  respectGitignore?: boolean;
  /** Fixed timestamp (e.g. for snapshot tests). Defaults to the current time. */
  generatedAt?: string;
}

/**
 * Runs the full deterministic analysis pipeline: discover → analyze imports →
 * build graph → detect cycles → group modules → evaluate policies → score.
 */
export function runAnalysis(options: RunAnalysisOptions): ScanResult {
  const { rootPath, config, analyze } = options;

  const discovered = discoverFiles({
    rootPath,
    include: config.include,
    exclude: config.exclude,
    testPatterns: config.tests.patterns,
    respectGitignore: options.respectGitignore ?? true,
  });

  const aliases = config.language.typescript.aliases;
  const { files, externalDependencies } = analyze(discovered, { aliases });

  const graph = buildGraph(files);
  const cycles = detectCycles(graph);
  const modules = buildModules(files, graph, config.modules);
  const graphIndex = new GraphIndex(graph);

  const findings = runPolicies(
    {
      config,
      files,
      graph,
      graphIndex,
      cycles,
      modules,
      ...(options.agentContext ? { agentContext: options.agentContext } : {}),
    },
    options.rules,
  );

  const health = calculateArchitectureHealth(findings, config.scoring);

  const metrics: RepositoryMetrics = {
    filesAnalyzed: files.length,
    modulesDetected: modules.filter((m) => m.files.length > 0).length,
    edgesDetected: graph.edges.length,
    circularDependencies: cycles.length,
    boundaryViolations: findings.filter((f) => f.ruleId === RULE_IDS.boundary).length,
    criticalFilesWithoutTests: findings.filter(
      (f) => f.ruleId === RULE_IDS.criticalPathTest,
    ).length,
  };

  const snapshot: RepositorySnapshot = {
    rootPath,
    packageManager: detectPackageManager(rootPath),
    languageProfiles: buildLanguageProfiles(files),
    files,
    modules,
    graph,
    cycles,
    externalDependencies,
    findings,
    metrics,
    generatedAt: options.generatedAt ?? new Date().toISOString(),
  };

  return { config, snapshot, health };
}

function buildLanguageProfiles(files: readonly SourceFile[]): LanguageProfile[] {
  let typescript = 0;
  let javascript = 0;
  for (const file of files) {
    if (file.language === 'typescript') typescript += 1;
    else if (file.language === 'javascript') javascript += 1;
  }
  const profiles: LanguageProfile[] = [];
  if (typescript > 0) profiles.push({ language: 'typescript', fileCount: typescript });
  if (javascript > 0) profiles.push({ language: 'javascript', fileCount: javascript });
  return profiles;
}

function detectPackageManager(rootPath: string): PackageManager {
  const has = (file: string): boolean => existsSync(join(rootPath, file));
  if (has('pnpm-lock.yaml')) return 'pnpm';
  if (has('yarn.lock')) return 'yarn';
  if (has('bun.lockb')) return 'bun';
  if (has('package-lock.json')) return 'npm';
  return 'unknown';
}
