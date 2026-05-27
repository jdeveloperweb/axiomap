import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Dirent } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import type { Command } from 'commander';
import {
  AxioMapError,
  loadConfig,
  renderAgentsMd,
  renderArchitectureMd,
  renderCodebaseMap,
  renderConfigTemplate,
  toPosix,
  type ConfigTemplateAi,
  type LoadedConfig,
  type ScanResult,
} from '@axiomap/core';
import { createAiClient, type AiClient, type DocKind } from '@axiomap/ai';
import { analyzeRepository } from '../analysis.js';
import { writeReports } from '../reporter.js';
import { writeGeneratedFiles } from '../generate.js';
import { withProgress, type ProgressTask } from '../progress.js';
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
  /** Run the full analysis and generate reports/docs after writing the config. */
  generate?: boolean;
}

export interface InitResult {
  loaded: LoadedConfig;
  result: ScanResult;
}

/**
 * Creates `.axiomap/config.yml`, and (when `generate` is set) runs the full
 * analysis and writes reports + agent docs in one go. Returns the analysis so
 * the caller can layer on optional AI output. Synchronous so config-overwrite
 * errors surface as thrown errors.
 */
export function runInit(options: InitOptions, ui: Ui): InitResult | undefined {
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

  const tsAliases = languages.includes('typescript') ? detectTsAliases(cwd) : {};

  const yaml = renderConfigTemplate({
    name,
    packageManager,
    languages,
    ...(Object.keys(tsAliases).length > 0 ? { tsAliases } : {}),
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

  if (!options.generate) {
    ui.print('');
    ui.print(colors.bold('Next steps:'));
    ui.print('  1. Review the boundaries and critical paths in your config.');
    ui.print('  2. Run `axiomap scan` to analyze your codebase.');
    ui.print('  3. Run `axiomap check` in CI to enforce architecture rules.');
    return undefined;
  }

  // One-shot: analyze and generate everything now.
  const loaded = loadConfig({ cwd });
  const result = analyzeRepository(loaded);
  const generate = loaded.config.agent.generate;
  const docs = writeGeneratedFiles(
    loaded,
    result,
    {
      agentsMd: generate.agentsMd,
      copilotInstructions: generate.copilotInstructions,
      codebaseMap: generate.codebaseMap,
      architectureMd: generate.architectureMd,
    },
    ui,
  );
  const reports = writeReports(loaded, result, undefined, ui);

  const m = result.snapshot.metrics;
  ui.print('');
  ui.print(
    `Analyzed ${m.filesAnalyzed} file(s), ${m.modulesDetected} module(s) — ` +
      `health ${result.health.score}/100 (${result.health.grade}).`,
  );
  ui.print(`${colors.green('✓')} Generated:`);
  for (const path of [...docs, ...reports]) ui.print(`- ${path}`);

  return { loaded, result };
}

/**
 * When AI is enabled, rewrites the generated docs (AGENTS.md, CODEBASE_MAP.md,
 * ARCHITECTURE.md) with the model — grounded on the deterministic baseline — and
 * adds an AI-authored OVERVIEW.md. Each step degrades gracefully: on any AI
 * failure (e.g. no API key) the deterministic version is kept.
 */
async function enrichDocsWithAi(ctx: InitResult, ui: Ui): Promise<void> {
  const { colors } = ui;

  let client: AiClient;
  try {
    client = createAiClient(ctx.loaded.config.ai);
  } catch (error) {
    ui.print(colors.yellow(`Skipped AI enrichment: ${messageOf(error)}`));
    return;
  }

  const root = ctx.loaded.rootPath;
  const generate = ctx.loaded.config.agent.generate;
  const footer = '\n\n> Enriched by AxioMap AI from a deterministic analysis.\n';

  const docs: Array<{ file: string; kind: DocKind; baseline: string }> = [];
  if (generate.agentsMd) {
    docs.push({ file: 'AGENTS.md', kind: 'agents', baseline: renderAgentsMd(ctx.result) });
  }
  if (generate.codebaseMap) {
    docs.push({
      file: 'CODEBASE_MAP.md',
      kind: 'codebase-map',
      baseline: renderCodebaseMap(ctx.result),
    });
  }
  if (generate.architectureMd) {
    docs.push({
      file: 'ARCHITECTURE.md',
      kind: 'architecture',
      baseline: renderArchitectureMd(ctx.result),
    });
  }

  // One independent AI call per file — run them all concurrently with a live
  // progress bar per file.
  const tasks: Array<ProgressTask<void>> = docs.map((doc) => ({
    label: doc.file,
    run: async () => {
      const enriched = await client.enrichDocument(doc.kind, doc.baseline, ctx.result);
      writeFileSync(resolve(root, doc.file), `${enriched.trim()}${footer}`, 'utf8');
    },
  }));
  tasks.push({
    label: 'OVERVIEW.md',
    run: async () => {
      const text = await client.summarizeArchitecture(ctx.result);
      writeFileSync(
        resolve(root, 'OVERVIEW.md'),
        `# ${ctx.loaded.config.project.name} — Overview\n\n${text}\n`,
        'utf8',
      );
    },
  });

  ui.print('');
  ui.print(colors.dim(`Enriching ${tasks.length} docs with AI (${client.provider})…`));
  const results = await withProgress(ui, tasks);

  const failed = results.filter((r) => !r.ok).length;
  ui.print('');
  if (failed === 0) {
    ui.print(`${colors.green('✓')} All docs enriched by AI.`);
  } else {
    ui.print(
      colors.yellow(`${failed} doc(s) kept their deterministic version (AI call failed).`),
    );
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const LANGUAGE_MARKERS: Array<{ language: string; files: string[] }> = [
  { language: 'typescript', files: ['tsconfig.json', 'package.json'] },
  { language: 'python', files: ['pyproject.toml', 'requirements.txt', 'setup.py'] },
  { language: 'go', files: ['go.mod'] },
  { language: 'rust', files: ['Cargo.toml'] },
  { language: 'java', files: ['pom.xml', 'build.gradle'] },
];

const DETECT_SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'out',
  '.next',
  'target',
  'vendor',
  '.venv',
  '__pycache__',
  'coverage',
  '.axiomap',
]);

/**
 * Detects languages by scanning the repo (root + subdirectories, shallow) for
 * marker files. Walking a few levels deep finds languages in monorepos where
 * code lives in subprojects (e.g. `web-ui/package.json`, `service/pom.xml`).
 */
function detectLanguages(cwd: string): { supported: string[]; unsupported: string[] } {
  const supported = new Set<string>();
  const unsupported = new Set<string>();

  const visit = (dir: string, depth: number): void => {
    let entries: Dirent[];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    const fileNames = new Set(entries.filter((e) => e.isFile()).map((e) => e.name));
    for (const marker of LANGUAGE_MARKERS) {
      if (marker.files.some((f) => fileNames.has(f))) {
        (AVAILABLE_LANGUAGES.includes(marker.language) ? supported : unsupported).add(
          marker.language,
        );
      }
    }
    if (depth <= 0) return;
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('.') && !DETECT_SKIP_DIRS.has(entry.name)) {
        visit(join(dir, entry.name), depth - 1);
      }
    }
  };

  visit(cwd, 3);
  return { supported: [...supported], unsupported: [...unsupported] };
}

/**
 * Detects tsconfig path aliases across the repo (root + subprojects) and
 * rebases them to repo-relative globs, so `@/...` imports resolve during
 * analysis. Best-effort: tolerant of JSONC comments and unreadable files.
 */
function detectTsAliases(cwd: string): Record<string, string> {
  const aliases: Record<string, string> = {};

  const visit = (dir: string, depth: number): void => {
    let entries: Dirent[];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    if (entries.some((e) => e.isFile() && e.name === 'tsconfig.json')) {
      readTsconfigAliases(dir, cwd, aliases);
    }
    if (depth <= 0) return;
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('.') && !DETECT_SKIP_DIRS.has(entry.name)) {
        visit(join(dir, entry.name), depth - 1);
      }
    }
  };

  visit(cwd, 3);
  return aliases;
}

function readTsconfigAliases(
  dir: string,
  cwd: string,
  aliases: Record<string, string>,
): void {
  try {
    const json = parseJsonc(readFileSync(join(dir, 'tsconfig.json'), 'utf8'));
    const compilerOptions = isRecord(json) ? json['compilerOptions'] : undefined;
    if (!isRecord(compilerOptions)) return;
    const baseUrl =
      typeof compilerOptions['baseUrl'] === 'string' ? compilerOptions['baseUrl'] : '.';
    const paths = compilerOptions['paths'];
    if (!isRecord(paths)) return;

    const baseDir = resolve(dir, baseUrl);
    for (const [key, value] of Object.entries(paths)) {
      const first = Array.isArray(value) ? value[0] : undefined;
      if (typeof first !== 'string' || key in aliases) continue;
      aliases[key] = toPosix(relative(cwd, resolve(baseDir, first)));
    }
  } catch {
    // Ignore unparseable tsconfig.
  }
}

/** Parses JSON that may contain comments and trailing commas (JSONC). */
function parseJsonc(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // Fall back to a string-aware comment strip (so globs like "**/*.ts" inside
    // string values are not mistaken for block comments) + trailing-comma fix.
    const stripped = stripJsoncComments(text).replace(/,(\s*[}\]])/g, '$1');
    return JSON.parse(stripped);
  }
}

/** Removes line and block comments while preserving string literals. */
function stripJsoncComments(text: string): string {
  let out = '';
  let inString = false;
  let inLine = false;
  let inBlock = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]!;
    const next = text[i + 1];
    if (inLine) {
      if (c === '\n') {
        inLine = false;
        out += c;
      }
      continue;
    }
    if (inBlock) {
      if (c === '*' && next === '/') {
        inBlock = false;
        i += 1;
      }
      continue;
    }
    if (inString) {
      out += c;
      if (c === '\\') {
        out += next ?? '';
        i += 1;
      } else if (c === '"') {
        inString = false;
      }
      continue;
    }
    if (c === '"') {
      inString = true;
      out += c;
    } else if (c === '/' && next === '/') {
      inLine = true;
      i += 1;
    } else if (c === '/' && next === '*') {
      inBlock = true;
      i += 1;
    } else {
      out += c;
    }
  }
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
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

interface InitFlags {
  config?: string;
  force?: boolean;
  minimal?: boolean;
  language?: string;
  ai?: boolean;
  aiProvider?: string;
  generate?: boolean; // false only when --no-generate is passed
  yes?: boolean;
}

/** Resolves AI + generate settings from flags, prompting interactively in a TTY. */
async function resolveInteractive(
  flags: InitFlags,
): Promise<{ ai?: ConfigTemplateAi; generate: boolean }> {
  const aiFromFlags: ConfigTemplateAi | undefined =
    flags.ai || flags.aiProvider
      ? { enabled: true, provider: parseAiProvider(flags.aiProvider) }
      : undefined;
  const generateDisabled = flags.generate === false;
  const interactive = Boolean(process.stdin.isTTY) && flags.yes !== true;

  if (!interactive) {
    return { ...(aiFromFlags ? { ai: aiFromFlags } : {}), generate: !generateDisabled };
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    let ai = aiFromFlags;
    if (!ai) {
      const useAi = (await rl.question('Enable optional AI explanations? (y/N) '))
        .trim()
        .toLowerCase()
        .startsWith('y');
      if (useAi) {
        const raw = (await rl.question('  Provider [openai/anthropic/local] (openai): '))
          .trim()
          .toLowerCase();
        const provider = raw === 'anthropic' || raw === 'local' ? raw : 'openai';
        ai = { enabled: true, provider };
      }
    }
    let generate = !generateDisabled;
    if (!generateDisabled) {
      const answer = (await rl.question('Generate reports and agent docs now? (Y/n) '))
        .trim()
        .toLowerCase();
      generate = !answer.startsWith('n');
    }
    return { ...(ai ? { ai } : {}), generate };
  } finally {
    rl.close();
  }
}

/** Registers the `init` subcommand. */
export function registerInitCommand(program: Command): void {
  program
    .command('init')
    .description('Set up AxioMap: create config and (by default) generate reports & docs.')
    .option('-c, --config <path>', 'path to write the config file')
    .option('--force', 'overwrite an existing config file')
    .option('--minimal', 'generate a minimal configuration')
    .option('--language <langs>', 'comma-separated languages to enable (overrides detection)')
    .option('--ai', 'enable the optional AI block (disabled by default)')
    .option('--ai-provider <provider>', 'AI provider: anthropic | openai | local')
    .option('--no-generate', 'only write the config; do not analyze/generate docs')
    .option('-y, --yes', 'accept defaults without interactive prompts')
    .action(async (flags: InitFlags, command: Command) => {
      const ui = uiFor(command);
      const { verbose } = resolveGlobals(command);
      try {
        const { ai, generate } = await resolveInteractive(flags);
        const languages = flags.language
          ? flags.language.split(',').map((l) => l.trim()).filter(Boolean)
          : undefined;

        const ctx = runInit(
          {
            cwd: process.cwd(),
            ...(flags.config ? { configPath: flags.config } : {}),
            ...(flags.force ? { force: true } : {}),
            ...(flags.minimal ? { minimal: true } : {}),
            ...(languages ? { languages } : {}),
            ...(ai ? { ai } : {}),
            generate,
          },
          ui,
        );

        if (ctx && ai?.enabled) {
          await enrichDocsWithAi(ctx, ui);
        }
      } catch (error) {
        process.exitCode = reportError(error, ui, verbose);
      }
    });
}
