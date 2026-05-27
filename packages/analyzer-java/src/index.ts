/**
 * @axiomap/analyzer-java — extracts and resolves Java import statements.
 */

export { parseJavaFile } from './import-parser.js';
export type { JavaRawImport, ParsedJavaFile } from './import-parser.js';
export { resolveJavaImport, SOURCE_ROOTS } from './resolver.js';
export type { JavaResolverContext, JavaResolution } from './resolver.js';
export { analyzeJavaFiles } from './java-analyzer.js';
export type { JavaAnalyzeOptions, JavaAnalyzeResult } from './java-analyzer.js';
export { javaAnalyzer } from './analyzer.js';
