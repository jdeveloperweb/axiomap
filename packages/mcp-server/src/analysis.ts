import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { analyzeFiles } from '@axiomap/analyzer-typescript';
import {
  loadConfig,
  runAnalysis,
  type AnalyzeFn,
  type LoadedConfig,
  type ScanResult,
} from '@axiomap/core';

const analyze: AnalyzeFn = (files, options) => analyzeFiles(files, options);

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
    analyze,
    agentContext: {
      agentsMdExists: existsSync(join(loaded.rootPath, 'AGENTS.md')),
      copilotInstructionsExists: existsSync(
        join(loaded.rootPath, '.github', 'copilot-instructions.md'),
      ),
    },
  });
  return { loaded, result };
}
