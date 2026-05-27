import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import type { Command } from 'commander';
import {
  AxioMapError,
  renderConfigTemplate,
  toPosix,
  type ConfigTemplateAi,
} from '@axiomap/core';
import { reportError } from '../errors.js';
import { AVAILABLE_LANGUAGES } from '../language-registry.js';
import { resolveGlobals, uiFor } from '../context.js';
import type { Ui } from '../ui.js';

export interface InitOptions {
  cwd: string;
  configPath?: string;
  force?: boolean;
  minimal?: boolean;
  /** Override detected languages (e.g. from --language). */
  languages?: string[];
  /** Optional AI block to write into the config. */
  ai?: ConfigTemplateAi;
}

/**
 * Creates `.axiomap/config.yml` (and the reports directory) without
 * overwriting an existing config unless `--force` is given. Detects languages
 * and package manager; AI stays disabled unless explicitly enabled.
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

  const detection = detectLanguages(cwd);
  const languages =
    options.languages && options.languages.length > 0
      ? options.languages
      : detection.supported.length > 0
        ? detection.supported
        : ['typescript'];

  const name = detectProjectName(cwd);
  const packageManager = detectPackageManager(cwd);
  ui.debug(`detected project "${name}" (${packageManager}), languages: ${languages.join(', ')}`);

  const yaml = renderConfigTemplate({
    name,
    packageManager,
    languages,
    ...(options.minimal ? { minimal: true } : {}),
    ...(options.ai ? { ai: options.ai } : {}),
  });

  mkdirSync(dirname(configPath), { recursive: true });
  writeFileSync(configPath, yaml, 'utf8');

  const reportsDir = resolve(cwd, '.axiomap', 'reports');
  mkdirSync(reportsDir, { recursive: true });
  const gitkeep = join(reportsDir, '.gitkeep');
  if (!existsSync(gitkeep)) writeFileSync(gitkeep, '');

  const { colors } = ui;
  ui.print(`${colors.green('✓')} Created ${toPosix(configPath)} (languages: ${languages.join(', ')})`);

  if (detection.unsupported.length > 0) {
    ui.print(
      colors.yellow(
        `Note: detected ${detection.unsupported.join(', ')} — analyzer(s) not available yet (on the roadmap).`,
      ),
    );
  }
  const unavailable = languages.filter((l) => !AVAILABLE_LANGUAGES.includes(l));
  if (unavailable.length > 0) {
    ui.print(
      colors.yellow(
        `Warning: ${unavailable.join(', ')} has no analyzer in this build; \`axiomap scan\` will error until it is available.`,
      ),
    );
  }
  if (options.ai?.enabled) {
    ui.print(
      colors.yellow(
        `AI enabled (${options.ai.provider}). Set the API key in the configured env var before running \`axiomap explain\`.`,
      ),
    );
  }

  ui.print('');
  ui.print(colors.bold('Next steps:'));
  ui.print('  1. Review the boundaries and critical paths in your config.');
  ui.print('  2. Run `axiomap scan` to analyze your codebase.');
  ui.print('  3. Run `axiomap check` in CI to enforce architecture rules.');
}

const LANGUAGE_MARKERS: Array<{ language: string; files: string[] }> = [
  { language: 'typescript', files: ['tsconfig.json', 'package.json'] },
  { language: 'python', files: ['pyproject.toml', 'requirements.txt', 'setup.py'] },
  { language: 'go', files: ['go.mod'] },
  { language: 'rust', files: ['Cargo.toml'] },
  { language: 'java', files: ['pom.xml', 'build.gradle'] },
];

function detectLanguages(cwd: string): { supported: string[]; unsupported: string[] } {
  const supported: string[] = [];
  const unsupported: string[] = [];
  for (const marker of LANGUAGE_MARKERS) {
    if (!marker.files.some((f) => existsSync(join(cwd, f)))) continue;
    if (AVAILABLE_LANGUAGES.includes(marker.language)) supported.push(marker.language);
    else unsupported.push(marker.language);
  }
  return { supported, unsupported };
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

function parseAiProvider(raw: string | undefined): ConfigTemplateAi['provider'] {
  if (raw === undefined) return 'anthropic';
  if (raw === 'anthropic' || raw === 'openai' || raw === 'local') return raw;
  throw new AxioMapError(
    `Unknown --ai-provider "${raw}". Expected anthropic, openai or local.`,
    'CONFIG_INVALID',
  );
}

/** Registers the `init` subcommand. */
export function registerInitCommand(program: Command): void {
  program
    .command('init')
    .description('Create a .axiomap/config.yml and reports directory.')
    .option('-c, --config <path>', 'path to write the config file')
    .option('--force', 'overwrite an existing config file')
    .option('--minimal', 'generate a minimal configuration')
    .option('--language <langs>', 'comma-separated languages to enable (overrides detection)')
    .option('--ai', 'enable the optional AI block (disabled by default)')
    .option('--ai-provider <provider>', 'AI provider: anthropic | openai | local')
    .action(
      (
        opts: {
          config?: string;
          force?: boolean;
          minimal?: boolean;
          language?: string;
          ai?: boolean;
          aiProvider?: string;
        },
        command: Command,
      ) => {
        const ui = uiFor(command);
        const { verbose } = resolveGlobals(command);
        try {
          const languages = opts.language
            ? opts.language.split(',').map((l) => l.trim()).filter(Boolean)
            : undefined;
          const ai: ConfigTemplateAi | undefined =
            opts.ai || opts.aiProvider
              ? { enabled: true, provider: parseAiProvider(opts.aiProvider) }
              : undefined;

          runInit(
            {
              cwd: process.cwd(),
              ...(opts.config ? { configPath: opts.config } : {}),
              ...(opts.force ? { force: true } : {}),
              ...(opts.minimal ? { minimal: true } : {}),
              ...(languages ? { languages } : {}),
              ...(ai ? { ai } : {}),
            },
            ui,
          );
        } catch (error) {
          process.exitCode = reportError(error, ui, verbose);
        }
      },
    );
}
