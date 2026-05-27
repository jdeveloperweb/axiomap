/**
 * Core domain model. These types are deterministic, serializable descriptions
 * of an analyzed repository. They contain no behavior and no IO.
 */

export type Language =
  | 'typescript'
  | 'javascript'
  | 'python'
  | 'go'
  | 'rust'
  | 'java'
  | 'unknown';

export type FileKind =
  | 'source'
  | 'test'
  | 'config'
  | 'documentation'
  | 'generated'
  | 'unknown';

export type ImportKind = 'static' | 'dynamic' | 'type-only' | 'unknown';

export type Severity = 'info' | 'warning' | 'error';

/** A single import/export edge discovered in a source file. */
export interface ImportEdge {
  /** POSIX relative path of the importing file. */
  from: string;
  /** POSIX relative path of the resolved target, or the raw specifier when external/unresolved. */
  to: string;
  /** The specifier exactly as written in source, e.g. `./x` or `react`. */
  rawSpecifier: string;
  /** POSIX relative path of the resolved internal target, if resolved. */
  resolvedPath?: string;
  kind: ImportKind;
  /** True when the specifier resolves to an external package (not an internal file). */
  isExternal: boolean;
  /** Bare package name for external imports, e.g. `@scope/pkg`. */
  packageName?: string;
}

/** An exported symbol (re-exports included). */
export interface ExportSymbol {
  name: string;
  /** Present for re-exports (`export { x } from './y'`). */
  fromSpecifier?: string;
}

/** A source file discovered and (optionally) analyzed in the repository. */
export interface SourceFile {
  /** Stable identifier; equal to {@link relativePath}. */
  id: string;
  absolutePath: string;
  relativePath: string;
  /** File extension including the dot, e.g. `.ts`. */
  extension: string;
  language: Language;
  kind: FileKind;
  sizeBytes: number;
  linesOfCode?: number;
  imports: ImportEdge[];
  exports?: ExportSymbol[];
  tags: string[];
}

export interface GraphNode {
  id: string;
  path: string;
  module?: string;
  kind: FileKind;
}

export interface GraphEdge {
  from: string;
  to: string;
  kind: ImportKind;
  weight?: number;
}

export interface DependencyGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** A group of files sharing a configured module path. */
export interface ModuleNode {
  id: string;
  name: string;
  path: string;
  files: string[];
  tags: string[];
  inboundDependencies: number;
  outboundDependencies: number;
  /** instability = out / (in + out); 0 when isolated. */
  instability: number;
}

/** A strongly-connected group of files that import each other (a cycle). */
export interface DependencyCycle {
  id: string;
  /** Member file paths, sorted for determinism. */
  files: string[];
  /** Human-readable edges within the cycle, e.g. `a.ts -> b.ts`. */
  edges: string[];
}

export type FindingCategory =
  | 'architecture'
  | 'dependency'
  | 'testing'
  | 'documentation'
  | 'risk';

export interface FindingEvidence {
  file?: string;
  line?: number;
  message: string;
}

/** A deterministic, explainable result produced by a policy rule. */
export interface Finding {
  id: string;
  ruleId: string;
  title: string;
  description: string;
  severity: Severity;
  category: FindingCategory;
  evidence: FindingEvidence[];
  recommendation?: string;
}

export type Grade = 'A' | 'B' | 'C' | 'D' | 'F';

export interface ScoreFactor {
  name: string;
  /** Signed impact on the score (negative reduces health). */
  impact: number;
  explanation: string;
}

export interface ArchitectureHealthScore {
  /** 0-100. */
  score: number;
  grade: Grade;
  factors: ScoreFactor[];
}

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface PrRiskScore {
  risk: RiskLevel;
  /** 0-100. */
  score: number;
  reasons: string[];
  changedFiles: string[];
  findings: Finding[];
}

export interface LanguageProfile {
  language: Exclude<Language, 'unknown'>;
  fileCount: number;
}

export interface RepositoryMetrics {
  filesAnalyzed: number;
  modulesDetected: number;
  edgesDetected: number;
  circularDependencies: number;
  boundaryViolations: number;
  criticalFilesWithoutTests: number;
}

export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun' | 'unknown';

/** Bare external packages imported by the repository, with usage counts. */
export interface ExternalDependency {
  packageName: string;
  importedByCount: number;
}

/** The complete, deterministic analyzed state of a repository. */
export interface RepositorySnapshot {
  rootPath: string;
  packageManager: PackageManager;
  languageProfiles: LanguageProfile[];
  files: SourceFile[];
  modules: ModuleNode[];
  graph: DependencyGraph;
  cycles: DependencyCycle[];
  externalDependencies: ExternalDependency[];
  findings: Finding[];
  metrics: RepositoryMetrics;
  /** ISO-8601 timestamp; the only intentionally non-deterministic field. */
  generatedAt: string;
}
