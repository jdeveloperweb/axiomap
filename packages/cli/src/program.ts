import { Command } from 'commander';
import { VERSION } from '@axiomap/core';
import { registerInitCommand } from './commands/init.js';
import { registerScanCommand } from './commands/scan.js';
import { registerCheckCommand } from './commands/check.js';
import { registerMapCommand } from './commands/map.js';
import { registerAgentContextCommand } from './commands/agent-context.js';
import { registerDiffCommand } from './commands/diff.js';
import { registerExplainCommand } from './commands/explain.js';

/**
 * Builds the root AxioMap CLI command.
 *
 * The program is constructed without side effects so it can be unit-tested
 * (e.g. parsing `--help`/`--version`) without spawning a process. Subcommands
 * are registered incrementally as each milestone lands.
 */
export function buildProgram(): Command {
  const program = new Command();

  program
    .name('axiomap')
    .description(
      'Codebase intelligence for humans and AI coding agents.\n' +
        'Maps your codebase, detects architectural risk, and generates context for AI agents.',
    )
    .version(VERSION, '-v, --version', 'Print the AxioMap version.')
    .option('--no-color', 'disable colored output')
    .option('--verbose', 'print verbose diagnostics to stderr')
    .showHelpAfterError('(add --help for usage information)');

  registerInitCommand(program);
  registerScanCommand(program);
  registerCheckCommand(program);
  registerMapCommand(program);
  registerAgentContextCommand(program);
  registerDiffCommand(program);
  registerExplainCommand(program);

  return program;
}
