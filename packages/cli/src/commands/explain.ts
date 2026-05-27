import type { Command } from 'commander';
import { loadConfig } from '@axiomap/core';
import {
  buildExplainPrompt,
  buildSummaryPrompt,
  createAiClient,
  type PromptOptions,
} from '@axiomap/ai';
import { analyzeRepository } from '../analysis.js';
import { reportError } from '../errors.js';
import { resolveGlobals, uiFor } from '../context.js';
import type { Ui } from '../ui.js';

export interface ExplainOptions {
  cwd: string;
  configPath?: string;
  summary?: boolean;
  redact?: boolean;
  dryRun?: boolean;
}

/**
 * Optional AI explanation of the analysis. Opt-in: does nothing useful unless
 * `ai.enabled` is set. `--dry-run` previews exactly what would be sent without
 * calling any provider or needing a key.
 */
export async function runExplain(options: ExplainOptions, ui: Ui): Promise<void> {
  const loaded = loadConfig({
    cwd: options.cwd,
    ...(options.configPath ? { configPath: options.configPath } : {}),
  });
  const result = analyzeRepository(loaded);
  const promptOptions: PromptOptions = { redact: options.redact === true };

  if (options.dryRun) {
    const prompt = options.summary
      ? buildSummaryPrompt(result, promptOptions)
      : buildExplainPrompt(result, promptOptions);
    ui.print(ui.colors.dim('# system'));
    ui.print(prompt.system);
    ui.print('');
    ui.print(ui.colors.dim('# user — exactly what would be sent to the provider'));
    ui.print(prompt.user);
    return;
  }

  const ai = loaded.config.ai;
  if (!ai.enabled) {
    const { colors } = ui;
    ui.print(colors.yellow('AI is disabled (opt-in).'));
    ui.print('Enable it in .axiomap/config.yml:');
    ui.print(colors.dim('  ai:\n    enabled: true\n    provider: anthropic'));
    ui.print(`Then set your API key in $${ai.apiKeyEnv}, or preview with --dry-run.`);
    return;
  }

  const client = createAiClient(ai);
  ui.debug(`using AI provider ${client.provider}`);
  const text = options.summary
    ? await client.summarizeArchitecture(result, promptOptions)
    : await client.explainFindings(result, promptOptions);
  ui.print(text);
}

/** Registers the `explain` subcommand. */
export function registerExplainCommand(program: Command): void {
  program
    .command('explain')
    .description('Explain findings using the optional AI integration (opt-in).')
    .option('-c, --config <path>', 'path to the AxioMap config file')
    .option('--summary', 'summarize the architecture instead of explaining findings')
    .option('--redact', 'replace file paths with placeholders before sending')
    .option('--dry-run', 'print the prompt that would be sent, without calling any provider')
    .action(
      async (
        opts: { config?: string; summary?: boolean; redact?: boolean; dryRun?: boolean },
        command: Command,
      ) => {
        const ui = uiFor(command);
        const { verbose } = resolveGlobals(command);
        try {
          await runExplain(
            {
              cwd: process.cwd(),
              ...(opts.config ? { configPath: opts.config } : {}),
              ...(opts.summary ? { summary: true } : {}),
              ...(opts.redact ? { redact: true } : {}),
              ...(opts.dryRun ? { dryRun: true } : {}),
            },
            ui,
          );
        } catch (error) {
          process.exitCode = reportError(error, ui, verbose);
        }
      },
    );
}
