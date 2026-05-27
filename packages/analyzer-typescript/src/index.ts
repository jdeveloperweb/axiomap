/**
 * @axiomap/analyzer-typescript — extracts and resolves import/export edges
 * from TypeScript and JavaScript source files using the TypeScript parser.
 */

export const ANALYZER_LANGUAGE = 'typescript' as const;

export { parseModule } from './import-parser.js';
export type { RawImport, ParsedModule } from './import-parser.js';
export {
  resolveImport,
  parsePackageName,
  RESOLVABLE_EXTENSIONS,
} from './resolver.js';
export type { ResolverContext, ResolutionResult } from './resolver.js';
export { analyzeFiles } from './ts-analyzer.js';
export type { AnalyzeOptions, AnalyzeResult } from './ts-analyzer.js';
export { typescriptAnalyzer } from './analyzer.js';
