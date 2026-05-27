import type { Command } from 'commander';
import {
  calculatePrRisk,
  getChangedFiles,
  loadConfig,
  renderPrReport,
  type GitRunner,
} from '@axiomap/core';
import { analyzeRepository } from '../analysis.js';
import { reportError } from '../errors.js';
import { resolveGlobals, uiFor } from '../context.js';
import type { Ui } from '../ui.js';

export interface DiffOptions {
  cwd: string;
  base: string;
  head: string;
  configPath?: string;
  json?: boolean;
  /** Injectable git runner (for testing). */
  run?: GitRunner;
}

/** Computes and prints the architecture risk of the diff between base and head. */
export function runDiff(options: DiffOptions, ui: Ui): void {
  const loaded = loadConfig({
    cwd: options.cwd,
    ...(options.configPath ? { configPath: options.configPath } : {}),
  });
  const result = analyzeRepository(loaded);

  const changedFiles = getChangedFiles({
    rootPath: loaded.rootPath,
    base: options.base,
    head: options.head,
    ...(options.run ? { run: options.run } : {}),
  });

  const risk = calculatePrRisk({
    config: loaded.config,
    snapshot: result.snapshot,
    changedFiles,
  });

  if (options.json) {
    ui.print(
      JSON.stringify(
        {
          risk: risk.risk,
          score: risk.score,
          reasons: risk.reasons,
          changedFiles: risk.changedFiles,
        },
        null,
        2,
      ),
    );
    return;
  }

  ui.print(renderPrReport(risk, result.health));
}

/** Registers the `diff` subcommand. */
export function registerDiffCommand(program: Command): void {
  program
    .command('diff')
    .description('Score the architectural risk of changes between two git refs.')
    .option('-c, --config <path>', 'path to the AxioMap config file')
    .option('--base <ref>', 'base git ref', 'main')
    .option('--head <ref>', 'head git ref', 'HEAD')
    .option('--json', 'print the risk result as JSON')
    .action(
      (
        opts: { config?: string; base: string; head: string; json?: boolean },
        command: Command,
      ) => {
        const ui = uiFor(command);
        const { verbose } = resolveGlobals(command);
        try {
          runDiff(
            {
              cwd: process.cwd(),
              base: opts.base,
              head: opts.head,
              ...(opts.config ? { configPath: opts.config } : {}),
              ...(opts.json ? { json: true } : {}),
            },
            ui,
          );
        } catch (error) {
          process.exitCode = reportError(error, ui, verbose);
        }
      },
    );
}
