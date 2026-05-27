import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { analyzeFiles } from '@axiomap/analyzer-typescript';
import {
  runAnalysis,
  type AnalyzeFn,
  type LoadedConfig,
  type ScanResult,
} from '@axiomap/core';

/** Bridges the TypeScript analyzer into the core analysis pipeline. */
export const analyze: AnalyzeFn = (files, options) => analyzeFiles(files, options);

/** Runs the full analysis for a loaded config, detecting agent-context files. */
export function analyzeRepository(loaded: LoadedConfig): ScanResult {
  return runAnalysis({
    rootPath: loaded.rootPath,
    config: loaded.config,
    analyze,
    agentContext: {
      agentsMdExists: existsSync(join(loaded.rootPath, 'AGENTS.md')),
      copilotInstructionsExists: existsSync(
        join(loaded.rootPath, '.github', 'copilot-instructions.md'),
      ),
    },
  });
}
