import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import type { Command } from 'commander';
import { AxioMapError, renderConfigTemplate, toPosix } from '@axiomap/core';
import { reportError } from '../errors.js';
import { resolveGlobals, uiFor } from '../context.js';
import type { Ui } from '../ui.js';

export interface InitOptions {
  cwd: string;
  configPath?: string;
  force?: boolean;
  minimal?: boolean;
}

/**
 * Creates `.axiomap/config.yml` (and the reports directory) without
 * overwriting an existing config unless `--force` is given.
 */
export function runInit(options: InitOptions, ui: Ui): void {
  const { cwd } = options;
  const configPath = resolve(cwd, options.configPath ?? '.axiomap/config.yml');

  if (existsSync(configPath) && !options.force) {
    throw new AxioMapError(
      `Configuration already exists at ${toPosix(configPath)}. Re-run with --force to overwrite.`,
      'CONFIG_INVALID',
    );
  }

  const name = detectProjectName(cwd);
  const packageManager = detectPackageManager(cwd);
  ui.debug(`detected project "${name}" (${packageManager})`);

  const yaml = renderConfigTemplate({
    name,
    packageManager,
    ...(options.minimal ? { minimal: true } : {}),
  });

  mkdirSync(dirname(configPath), { recursive: true });
  writeFileSync(configPath, yaml, 'utf8');

  const reportsDir = resolve(cwd, '.axiomap', 'reports');
  mkdirSync(reportsDir, { recursive: true });
  const gitkeep = join(reportsDir, '.gitkeep');
  if (!existsSync(gitkeep)) writeFileSync(gitkeep, '');

  const { colors } = ui;
  ui.print(`${colors.green('✓')} Created ${toPosix(configPath)}`);
  ui.print('');
  ui.print(colors.bold('Next steps:'));
  ui.print('  1. Review the boundaries and critical paths in your config.');
  ui.print('  2. Run `axiomap scan` to analyze your codebase.');
  ui.print('  3. Run `axiomap check` in CI to enforce architecture rules.');
}

function detectProjectName(cwd: string): string {
  const pkgPath = join(cwd, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      const contents = readFileSync(pkgPath, 'utf8');
      // Strip a leading UTF-8 BOM (char code 0xFEFF), which breaks JSON.parse.
      const raw = contents.charCodeAt(0) === 0xfeff ? contents.slice(1) : contents;
      const pkg = JSON.parse(raw) as { name?: unknown };
      if (typeof pkg.name === 'string' && pkg.name.length > 0) {
        return pkg.name.replace(/^@[^/]+\//, '');
      }
    } catch {
      // Fall through to directory name on unparseable package.json.
    }
  }
  return basename(cwd) || 'my-project';
}

function detectPackageManager(cwd: string): string {
  const has = (file: string): boolean => existsSync(join(cwd, file));
  if (has('pnpm-lock.yaml')) return 'pnpm';
  if (has('yarn.lock')) return 'yarn';
  if (has('bun.lockb')) return 'bun';
  if (has('package-lock.json')) return 'npm';
  return 'pnpm';
}

/** Registers the `init` subcommand. */
export function registerInitCommand(program: Command): void {
  program
    .command('init')
    .description('Create a .axiomap/config.yml and reports directory.')
    .option('-c, --config <path>', 'path to write the config file')
    .option('--force', 'overwrite an existing config file')
    .option('--minimal', 'generate a minimal configuration')
    .action((opts: { config?: string; force?: boolean; minimal?: boolean }, command: Command) => {
      const ui = uiFor(command);
      const { verbose } = resolveGlobals(command);
      try {
        runInit(
          {
            cwd: process.cwd(),
            ...(opts.config ? { configPath: opts.config } : {}),
            ...(opts.force ? { force: true } : {}),
            ...(opts.minimal ? { minimal: true } : {}),
          },
          ui,
        );
      } catch (error) {
        process.exitCode = reportError(error, ui, verbose);
      }
    });
}
