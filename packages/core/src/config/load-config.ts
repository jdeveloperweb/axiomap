import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { parse as parseYaml, YAMLParseError } from 'yaml';
import { z } from 'zod';
import { ConfigError } from '../errors.js';
import { normalizeRelative, toPosix } from '../paths.js';
import {
  formatConfigIssues,
  axioMapConfigSchema,
  type AxioMapConfig,
} from './schema.js';

/**
 * Config file names searched (in order) when no explicit `--config` is given.
 * The canonical location is `.axiomap/config.yml` (TDD §15.1); the root-level
 * names are accepted for convenience.
 */
export const CONFIG_SEARCH_PATHS = [
  '.axiomap/config.yml',
  '.axiomap/config.yaml',
  'axiomap.config.yml',
  'axiomap.config.yaml',
] as const;

export interface LoadConfigOptions {
  /** Directory to resolve relative config paths and search from. */
  cwd?: string;
  /** Explicit path to a config file, relative to `cwd` or absolute. */
  configPath?: string;
}

export interface LoadedConfig {
  config: AxioMapConfig;
  /** Absolute path to the config file that was loaded. */
  configPath: string;
  /** Absolute path to the analyzed repository root (`project.root`). */
  rootPath: string;
}

/** Validates and normalizes an already-parsed config value. */
export function parseConfigObject(data: unknown, source = 'config'): AxioMapConfig {
  try {
    const config = axioMapConfigSchema.parse(data);
    return normalizeConfigPaths(config);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ConfigError(
        `Invalid AxioMap configuration in ${source}:\n${formatConfigIssues(error)}`,
        'CONFIG_INVALID',
        { cause: error },
      );
    }
    throw error;
  }
}

/** Parses, validates and normalizes a YAML config string. */
export function parseConfigYaml(yaml: string, source = 'config'): AxioMapConfig {
  let data: unknown;
  try {
    data = parseYaml(yaml);
  } catch (error) {
    if (error instanceof YAMLParseError) {
      throw new ConfigError(
        `Could not parse YAML in ${source}: ${error.message}`,
        'CONFIG_INVALID',
        { cause: error },
      );
    }
    throw error;
  }
  if (data === null || data === undefined) {
    throw new ConfigError(`Configuration file ${source} is empty.`, 'CONFIG_INVALID');
  }
  return parseConfigObject(data, source);
}

/**
 * Locates, reads, parses, validates and normalizes the AxioMap config.
 *
 * @throws {ConfigError} `CONFIG_NOT_FOUND` if no config file exists, or
 *   `CONFIG_INVALID` if the file cannot be parsed or fails validation.
 */
export function loadConfig(options: LoadConfigOptions = {}): LoadedConfig {
  const cwd = options.cwd ? resolve(options.cwd) : process.cwd();
  const configPath = resolveConfigPath(cwd, options.configPath);

  const raw = readFileSync(configPath, 'utf8');
  const config = parseConfigYaml(raw, toPosix(configPath));
  const rootPath = resolve(cwd, config.project.root);

  return { config, configPath, rootPath };
}

function resolveConfigPath(cwd: string, explicit?: string): string {
  if (explicit) {
    const candidate = isAbsolute(explicit) ? explicit : resolve(cwd, explicit);
    if (!existsSync(candidate)) {
      throw new ConfigError(
        `Configuration file not found: ${toPosix(candidate)}`,
        'CONFIG_NOT_FOUND',
      );
    }
    return candidate;
  }

  for (const relative of CONFIG_SEARCH_PATHS) {
    const candidate = resolve(cwd, relative);
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new ConfigError(
    `No AxioMap configuration found. Looked for ${CONFIG_SEARCH_PATHS.join(
      ', ',
    )} in ${toPosix(cwd)}.\nRun \`axiomap init\` to create one.`,
    'CONFIG_NOT_FOUND',
  );
}

/**
 * Normalizes every path-like field in the config to POSIX form.
 *
 * Directory-like fields (`root`, module paths, `reportsDir`) are fully
 * normalized (collapsing `./` and `..`). Glob fields (`include`, `exclude`,
 * boundary patterns, critical paths, test patterns) only get slash conversion
 * so that `**` and other wildcards are preserved verbatim.
 */
function normalizeConfigPaths(config: AxioMapConfig): AxioMapConfig {
  return {
    ...config,
    project: { ...config.project, root: normalizeRelative(config.project.root) },
    include: config.include.map(toPosix),
    exclude: config.exclude.map(toPosix),
    modules: config.modules.map((m) => ({ ...m, path: normalizeRelative(m.path) })),
    architecture: {
      ...config.architecture,
      boundaries: config.architecture.boundaries.map((b) => ({
        ...b,
        from: toPosix(b.from),
        cannotImport: b.cannotImport.map(toPosix),
      })),
    },
    criticalPaths: config.criticalPaths.map((c) => ({
      ...c,
      path: toPosix(c.path),
    })),
    tests: { ...config.tests, patterns: config.tests.patterns.map(toPosix) },
    output: {
      ...config.output,
      reportsDir: normalizeRelative(config.output.reportsDir),
    },
  };
}
