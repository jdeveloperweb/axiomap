import type { Command } from 'commander';
import { loadConfig } from '@axiomap/core';
import { analyzeRepository } from '../analysis.js';
import { writeGeneratedFiles } from '../generate.js';
import { reportError } from '../errors.js';
import { resolveGlobals, uiFor } from '../context.js';
import type { Ui } from '../ui.js';

export interface MapOptions {
  cwd: string;
  configPath?: string;
  architecture?: boolean;
}

/** Generates `CODEBASE_MAP.md` (and `ARCHITECTURE.md` unless disabled). */
export function runMap(options: MapOptions, ui: Ui): string[] {
  const loaded = loadConfig({
    cwd: options.cwd,
    ...(options.configPath ? { configPath: options.configPath } : {}),
  });
  const result = analyzeRepository(loaded);

  const written = writeGeneratedFiles(
    loaded,
    result,
    {
      codebaseMap: true,
      architectureMd:
        options.architecture !== false && loaded.config.agent.generate.architectureMd,
    },
    ui,
  );

  ui.print(`${ui.colors.green('✓')} Generated:`);
  for (const path of written) ui.print(`- ${path}`);
  return written;
}

/** Registers the `map` subcommand. */
export function registerMapCommand(program: Command): void {
  program
    .command('map')
    .description('Generate CODEBASE_MAP.md and ARCHITECTURE.md.')
    .option('-c, --config <path>', 'path to the AxioMap config file')
    .option('--no-architecture', 'do not generate ARCHITECTURE.md')
    .action((opts: { config?: string; architecture?: boolean }, command: Command) => {
      const ui = uiFor(command);
      const { verbose } = resolveGlobals(command);
      try {
        runMap(
          {
            cwd: process.cwd(),
            ...(opts.config ? { configPath: opts.config } : {}),
            ...(opts.architecture === false ? { architecture: false } : {}),
          },
          ui,
        );
      } catch (error) {
        process.exitCode = reportError(error, ui, verbose);
      }
    });
}
