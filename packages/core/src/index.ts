/**
 * @axiomap/core — deterministic codebase analysis.
 *
 * The core is local-first and does not depend on any LLM, network call or
 * external provider. Analysis features are added incrementally per milestone;
 * this entry point re-exports the stable public surface.
 */

/** Current AxioMap core version. Kept in sync with package.json on release. */
export const VERSION = '0.1.0';

export * from './errors.js';
export * from './domain/types.js';
export * from './config/index.js';
export * from './scanner/index.js';
export * from './graph/index.js';
export * from './policy/index.js';
export * from './scoring/index.js';
export * from './report/index.js';
export * from './git/index.js';
export { runAnalysis } from './analysis/run-analysis.js';
export type {
  AnalyzeFn,
  AnalyzeResult,
  RunAnalysisOptions,
} from './analysis/run-analysis.js';
export { createCompositeAnalyzer } from './analysis/composite-analyzer.js';
export type { LanguageAnalyzer } from './analysis/composite-analyzer.js';
export { detectStack } from './analysis/stack.js';
export type { StackItem } from './analysis/stack.js';
export type { ScanResult } from './domain/result.js';
export { createMatcher } from './glob.js';
export { toPosix, normalizeRelative, relativePosix } from './paths.js';
