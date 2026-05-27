import type { LanguageAnalyzer } from '@axiomap/core';
import { analyzeJavaFiles } from './java-analyzer.js';

/** Language-analyzer descriptor for the AxioMap registry. */
export const javaAnalyzer: LanguageAnalyzer = {
  id: 'java',
  extensions: ['.java'],
  analyze: (files, options) => analyzeJavaFiles(files, options),
};
