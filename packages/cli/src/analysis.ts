import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { runAnalysis, type LoadedConfig, type ScanResult } from '@axiomap/core';
import { buildAnalyzer } from './language-registry.js';

/** Runs the full analysis for a loaded config, detecting agent-context files. */
export function analyzeRepository(loaded: LoadedConfig): ScanResult {
  return runAnalysis({
    rootPath: loaded.rootPath,
    config: loaded.config,
    analyze: buildAnalyzer(loaded.config),
    agentContext: {
      agentsMdExists: existsSync(join(loaded.rootPath, 'AGENTS.md')),
      copilotInstructionsExists: existsSync(
        join(loaded.rootPath, '.github', 'copilot-instructions.md'),
      ),
    },
  });
}
