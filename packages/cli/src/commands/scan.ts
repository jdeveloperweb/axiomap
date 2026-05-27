import type { Command } from 'commander';
import { loadConfig } from '@axiomap/core';
import { analyzeRepository } from '../analysis.js';
import { printJson, printScanSummary, writeReports } from '../reporter.js';
import { reportError } from '../errors.js';
import { resolveGlobals, uiFor } from '../context.js';
import type { Ui } from '../ui.js';

export interface ScanOptions {
  cwd: string;
  configPath?: string;
  json?: boolean;
  output?: string;
  write?: boolean;
}

/** Runs a full scan: load config, analyze, write reports and print a summary. */
export function runScan(options: ScanOptions, ui: Ui): void {
  const loaded = loadConfig({
    cwd: options.cwd,
    ...(options.configPath ? { configPath: options.configPath } : {}),
  });
  ui.debug(`loaded config from ${loaded.configPath}`);

  const result = analyzeRepository(loaded);

  if (options.json) {
    printJson(result, ui);
    return;
  }

  const written =
    options.write === false
      ? []
      : writeReports(loaded, result, options.output, ui);
  printScanSummary(result, written, ui);
}

/** Registers the `scan` subcommand. */
export function registerScanCommand(program: Command): void {
  program
    .command('scan')
    .description('Analyze the repository, write reports and print a summary.')
    .option('-c, --config <path>', 'path to the AxioMap config file')
    .option('--json', 'print the JSON report to stdout instead of writing files')
    .option('-o, --output <file>', 'write the Markdown report to a specific file')
    .option('--no-write', 'do not write report files to disk')
    .action(
      (
        opts: { config?: string; json?: boolean; output?: string; write?: boolean },
        command: Command,
      ) => {
        const ui = uiFor(command);
        const { verbose } = resolveGlobals(command);
        try {
          runScan(
            {
              cwd: process.cwd(),
              ...(opts.config ? { configPath: opts.config } : {}),
              ...(opts.json ? { json: true } : {}),
              ...(opts.output ? { output: opts.output } : {}),
              ...(opts.write === false ? { write: false } : {}),
            },
            ui,
          );
        } catch (error) {
          process.exitCode = reportError(error, ui, verbose);
        }
      },
    );
}
