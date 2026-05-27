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

/**
 * Registry of available language analyzers. New languages (python, go, …) plug
 * in here as separate packages implementing {@link LanguageAnalyzer}; nothing
 * else in the pipeline changes.
 */
const REGISTRY: Record<string, LanguageAnalyzer> = {
  typescript: typescriptAnalyzer,
  // The TypeScript analyzer also parses JavaScript.
  javascript: typescriptAnalyzer,
  python: pythonAnalyzer,
  java: javaAnalyzer,
};

/** Language ids supported by this build. */
export const AVAILABLE_LANGUAGES = Object.keys(REGISTRY);

/**
 * Builds a composite analyzer from the languages enabled in config. Throws a
 * friendly error if a configured language has no analyzer in this build.
 */
export function buildAnalyzer(config: AxioMapConfig): AnalyzeFn {
  const selected: LanguageAnalyzer[] = [];
  const seen = new Set<LanguageAnalyzer>();

  for (const id of config.languages) {
    const analyzer = REGISTRY[id];
    if (!analyzer) {
      throw new AxioMapError(
        `Language "${id}" is not available in this build. ` +
          `Available: ${AVAILABLE_LANGUAGES.join(', ')}. ` +
          `Support for more languages is on the roadmap.`,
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
