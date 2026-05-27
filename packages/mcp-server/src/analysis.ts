import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  loadConfig,
  runAnalysis,
  type LoadedConfig,
  type ScanResult,
} from '@axiomap/core';
import { buildAnalyzer } from './language-registry.js';

export interface RepoContext {
  loaded: LoadedConfig;
  result: ScanResult;
}

/** Loads config from `cwd` and runs the full analysis once for the server. */
export function loadRepoContext(cwd: string, configPath?: string): RepoContext {
  const loaded = loadConfig({ cwd, ...(configPath ? { configPath } : {}) });
  const result = runAnalysis({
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
  return { loaded, result };
}
