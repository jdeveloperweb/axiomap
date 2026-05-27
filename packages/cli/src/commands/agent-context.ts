import type { Command } from 'commander';
import { loadConfig, AxioMapError } from '@axiomap/core';
import { analyzeRepository } from '../analysis.js';
import { writeGeneratedFiles, type GenerateSelection } from '../generate.js';
import { reportError } from '../errors.js';
import { resolveGlobals, uiFor } from '../context.js';
import type { Ui } from '../ui.js';

export type AgentTarget = 'claude' | 'copilot' | 'cursor';

export interface AgentContextOptions {
  cwd: string;
  configPath?: string;
  target?: AgentTarget;
  all?: boolean;
}

/**
 * Generates agent-context files (`AGENTS.md`, `.github/copilot-instructions.md`,
 * `CODEBASE_MAP.md`). With no `--target`/`--all`, generation follows the
 * `agent.generate` toggles in config; an explicit target overrides them.
 */
export function runAgentContext(options: AgentContextOptions, ui: Ui): string[] {
  const loaded = loadConfig({
    cwd: options.cwd,
    ...(options.configPath ? { configPath: options.configPath } : {}),
  });
  const result = analyzeRepository(loaded);
  const generate = loaded.config.agent.generate;

  let selection: GenerateSelection;
  if (options.all) {
    selection = { agentsMd: true, copilotInstructions: true, codebaseMap: true };
  } else if (options.target) {
    selection = selectionForTarget(options.target);
  } else {
    selection = {
      agentsMd: generate.agentsMd,
      copilotInstructions: generate.copilotInstructions,
      codebaseMap: generate.codebaseMap,
    };
  }

  const written = writeGeneratedFiles(loaded, result, selection, ui);
  if (written.length === 0) {
    ui.print('Nothing to generate (all agent-context outputs are disabled in config).');
    return written;
  }

  ui.print(`${ui.colors.green('✓')} Generated:`);
  for (const path of written) ui.print(`- ${path}`);
  return written;
}

function selectionForTarget(target: AgentTarget): GenerateSelection {
  switch (target) {
    case 'copilot':
      return { copilotInstructions: true, codebaseMap: true };
    case 'claude':
    case 'cursor':
      return { agentsMd: true, codebaseMap: true };
  }
}

/** Registers the `agent-context` subcommand. */
export function registerAgentContextCommand(program: Command): void {
  program
    .command('agent-context')
    .description('Generate AGENTS.md, copilot instructions and CODEBASE_MAP.md.')
    .option('-c, --config <path>', 'path to the AxioMap config file')
    .option('--target <target>', 'target agent: claude, copilot or cursor')
    .option('--all', 'generate every enabled agent-context file')
    .action((opts: { config?: string; target?: string; all?: boolean }, command: Command) => {
      const ui = uiFor(command);
      const { verbose } = resolveGlobals(command);
      try {
        const target = parseTarget(opts.target);
        runAgentContext(
          {
            cwd: process.cwd(),
            ...(opts.config ? { configPath: opts.config } : {}),
            ...(target ? { target } : {}),
            ...(opts.all ? { all: true } : {}),
          },
          ui,
        );
      } catch (error) {
        process.exitCode = reportError(error, ui, verbose);
      }
    });
}

function parseTarget(raw: string | undefined): AgentTarget | undefined {
  if (raw === undefined) return undefined;
  if (raw === 'claude' || raw === 'copilot' || raw === 'cursor') return raw;
  throw new AxioMapError(
    `Unknown --target "${raw}". Expected claude, copilot or cursor.`,
    'CONFIG_INVALID',
  );
}
