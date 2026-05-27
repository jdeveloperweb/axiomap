import type { Command } from 'commander';
import { loadConfig, AxioMapError, type Finding } from '@axiomap/core';
import { analyzeRepository } from '../analysis.js';
import { EXIT, reportError } from '../errors.js';
import { resolveGlobals, uiFor } from '../context.js';
import type { Ui } from '../ui.js';

export interface CheckOptions {
  cwd: string;
  configPath?: string;
  failBelow?: number;
  strict?: boolean;
}

/**
 * CI-mode check. Returns {@link EXIT.findings} (1) when there are error-level
 * findings or the health score is below the threshold; otherwise
 * {@link EXIT.ok} (0). In `--strict` mode, warnings also fail.
 */
export function runCheck(options: CheckOptions, ui: Ui): number {
  const loaded = loadConfig({
    cwd: options.cwd,
    ...(options.configPath ? { configPath: options.configPath } : {}),
  });
  ui.debug(`loaded config from ${loaded.configPath}`);

  const result = analyzeRepository(loaded);
  const { colors } = ui;

  const failBelow = options.failBelow ?? result.config.scoring.failBelow;
  const errors = result.snapshot.findings.filter((f) => f.severity === 'error');
  const warnings = result.snapshot.findings.filter((f) => f.severity === 'warning');
  const belowThreshold = result.health.score < failBelow;
  const failed =
    errors.length > 0 || belowThreshold || (options.strict === true && warnings.length > 0);

  ui.print(
    `Architecture health: ${result.health.score}/100 (${result.health.grade}) — threshold ${failBelow}`,
  );
  ui.print(`Errors: ${errors.length}  Warnings: ${warnings.length}`);

  if (errors.length > 0) {
    ui.print('');
    ui.print(colors.red('Blocking findings:'));
    for (const f of errors) ui.print(`  ${describe(f)}`);
  }
  if (options.strict && warnings.length > 0) {
    ui.print('');
    ui.print(colors.yellow('Warnings (strict mode):'));
    for (const f of warnings) ui.print(`  ${describe(f)}`);
  }

  ui.print('');
  if (failed) {
    const reason =
      errors.length > 0
        ? 'error-level findings'
        : belowThreshold
          ? `health score below ${failBelow}`
          : 'warnings in strict mode';
    ui.print(colors.red(`✗ check failed (${reason})`));
    return EXIT.findings;
  }

  ui.print(colors.green('✓ check passed'));
  return EXIT.ok;
}

function describe(finding: Finding): string {
  const where = finding.evidence[0]?.file ? ` (${finding.evidence[0].file})` : '';
  return `- ${finding.title}: ${finding.description}${where}`;
}

/** Registers the `check` subcommand. */
export function registerCheckCommand(program: Command): void {
  program
    .command('check')
    .description('Run policies and fail (exit 1) on errors or low health (CI mode).')
    .option('-c, --config <path>', 'path to the AxioMap config file')
    .option('--fail-below <score>', 'fail when the health score is below this value')
    .option('--strict', 'treat warnings as failures')
    .action(
      (opts: { config?: string; failBelow?: string; strict?: boolean }, command: Command) => {
        const ui = uiFor(command);
        const { verbose } = resolveGlobals(command);
        try {
          const failBelow = parseFailBelow(opts.failBelow);
          process.exitCode = runCheck(
            {
              cwd: process.cwd(),
              ...(opts.config ? { configPath: opts.config } : {}),
              ...(failBelow !== undefined ? { failBelow } : {}),
              ...(opts.strict ? { strict: true } : {}),
            },
            ui,
          );
        } catch (error) {
          process.exitCode = reportError(error, ui, verbose);
        }
      },
    );
}

function parseFailBelow(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > 100) {
    throw new AxioMapError(
      `--fail-below must be an integer between 0 and 100 (received "${raw}").`,
      'CONFIG_INVALID',
    );
  }
  return value;
}
