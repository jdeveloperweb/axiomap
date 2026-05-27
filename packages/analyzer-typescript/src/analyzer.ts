import type { LanguageAnalyzer } from '@axiomap/core';
import { RESOLVABLE_EXTENSIONS } from './resolver.js';
import { analyzeFiles } from './ts-analyzer.js';

/**
 * Language-analyzer descriptor for the AxioMap registry. Declares the TS/JS
 * extensions this package owns and wires {@link analyzeFiles} as its analyzer.
 */
export const typescriptAnalyzer: LanguageAnalyzer = {
  id: 'typescript',
  extensions: RESOLVABLE_EXTENSIONS,
  analyze: (files, options) => analyzeFiles(files, options),
};
