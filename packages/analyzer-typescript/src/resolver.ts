import path from 'node:path';
import { toPosix } from '@axiomap/core';

/** Extensions tried when resolving an extensionless relative import. */
export const RESOLVABLE_EXTENSIONS = [
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mts',
  '.cts',
  '.mjs',
  '.cjs',
] as const;

const INDEX_BASENAMES = ['index'] as const;

export interface ResolverContext {
  /** Set of repo-relative POSIX paths of all known internal files. */
  knownFiles: ReadonlySet<string>;
  /** tsconfig-style aliases, e.g. `{ "@/*": "src/*" }`. */
  aliases?: Record<string, string>;
}

export interface ResolutionResult {
  resolved: boolean;
  isExternal: boolean;
  /** Repo-relative POSIX path of the resolved internal file, when resolved. */
  resolvedPath?: string;
  /** Bare package name for external specifiers. */
  packageName?: string;
}

/**
 * Resolves an import specifier from `importerPath` against the set of known
 * files (TDD §17.3):
 *
 * 1. relative specifiers (`.`/`..`) are resolved against the importer dir;
 * 2. known extensions and `index.*` files are tried in order;
 * 3. tsconfig aliases are expanded and resolved from the repo root;
 * 4. anything else is reported as an external package.
 */
export function resolveImport(
  importerPath: string,
  specifier: string,
  context: ResolverContext,
): ResolutionResult {
  if (specifier.startsWith('.')) {
    const baseDir = path.posix.dirname(toPosix(importerPath));
    const target = path.posix.normalize(path.posix.join(baseDir, specifier));
    return resolveInternal(target, context.knownFiles);
  }

  const aliased = expandAlias(specifier, context.aliases);
  if (aliased !== undefined) {
    const result = resolveInternal(aliased, context.knownFiles);
    if (result.resolved) return result;
    // An alias that does not resolve to a file is still an internal concern,
    // not an external package; report it as unresolved-internal.
    return { resolved: false, isExternal: false };
  }

  return { resolved: false, isExternal: true, packageName: parsePackageName(specifier) };
}

/** Trailing source extensions that may be stripped and re-tried. */
const SOURCE_EXTENSION_RE = /\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/;

function resolveInternal(
  target: string,
  knownFiles: ReadonlySet<string>,
): ResolutionResult {
  const normalized = target.replace(/^\.\//, '');
  const found = (resolvedPath: string): ResolutionResult => ({
    resolved: true,
    isExternal: false,
    resolvedPath,
  });

  // 1. Exact path (specifier already pointed at a known file).
  if (knownFiles.has(normalized)) return found(normalized);

  // A specifier like `./x.js` (ESM/TS style) should map to `./x.ts`; strip any
  // trailing source extension and try the known extensions against the base.
  const base = normalized.replace(SOURCE_EXTENSION_RE, '');

  // 2. <base><ext>
  for (const ext of RESOLVABLE_EXTENSIONS) {
    const candidate = `${base}${ext}`;
    if (knownFiles.has(candidate)) return found(candidate);
  }

  // 3. <base>/index<ext>
  for (const indexBase of INDEX_BASENAMES) {
    for (const ext of RESOLVABLE_EXTENSIONS) {
      const candidate = path.posix.join(base, `${indexBase}${ext}`);
      if (knownFiles.has(candidate)) return found(candidate);
    }
  }

  return { resolved: false, isExternal: false };
}

/**
 * Expands a tsconfig-style alias to a repo-relative path, or returns undefined
 * when the specifier matches no alias. Supports trailing `/*` wildcards and
 * exact keys.
 */
function expandAlias(
  specifier: string,
  aliases: Record<string, string> | undefined,
): string | undefined {
  if (!aliases) return undefined;

  for (const [key, value] of Object.entries(aliases)) {
    if (key.endsWith('/*') && value.endsWith('/*')) {
      const keyPrefix = key.slice(0, -1); // keep trailing slash, drop '*'
      if (specifier.startsWith(keyPrefix)) {
        const rest = specifier.slice(keyPrefix.length);
        return toPosix(value.slice(0, -1) + rest);
      }
    } else if (specifier === key) {
      return toPosix(value);
    }
  }
  return undefined;
}

/** Extracts the bare package name (handles scoped packages and subpaths). */
export function parsePackageName(specifier: string): string {
  const parts = specifier.split('/');
  if (specifier.startsWith('@')) {
    return parts.slice(0, 2).join('/');
  }
  return parts[0] ?? specifier;
}
