import {
  AxioMapError,
  createCompositeAnalyzer,
  type AnalyzeFn,
  type AxioMapConfig,
  type LanguageAnalyzer,
} from '@axiomap/core';
import { typescriptAnalyzer } from '@axiomap/analyzer-typescript';
import { pythonAnalyzer } from '@axiomap/analyzer-python';
import { javaAnalyzer } from '@axiomap/analyzer-java';

const REGISTRY: Record<string, LanguageAnalyzer> = {
  typescript: typescriptAnalyzer,
  javascript: typescriptAnalyzer,
  python: pythonAnalyzer,
  java: javaAnalyzer,
};

/** Builds a composite analyzer from the languages enabled in config. */
export function buildAnalyzer(config: AxioMapConfig): AnalyzeFn {
  const selected: LanguageAnalyzer[] = [];
  const seen = new Set<LanguageAnalyzer>();
  for (const id of config.languages) {
    const analyzer = REGISTRY[id];
    if (!analyzer) {
      throw new AxioMapError(
        `Language "${id}" is not available in this build. Available: ${Object.keys(
          REGISTRY,
        ).join(', ')}.`,
        'UNSUPPORTED_LANGUAGE',
      );
    }
    if (!seen.has(analyzer)) {
      seen.add(analyzer);
      selected.push(analyzer);
    }
  }
  return createCompositeAnalyzer(selected);
}
