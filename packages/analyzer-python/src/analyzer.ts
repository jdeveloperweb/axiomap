import type { LanguageAnalyzer } from '@axiomap/core';
import { analyzePythonFiles } from './py-analyzer.js';

/** Language-analyzer descriptor for the AxioMap registry. */
export const pythonAnalyzer: LanguageAnalyzer = {
  id: 'python',
  extensions: ['.py', '.pyi'],
  analyze: (files, options) => analyzePythonFiles(files, options),
};
