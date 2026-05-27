import path from 'node:path';
import { toPosix } from '@axiomap/core';

/** Source-root prefixes tried for absolute imports (covers `src/` layouts). */
export const SOURCE_ROOTS = ['', 'src'] as const;

export interface PyResolverContext {
  /** Repo-relative POSIX paths of all known Python files. */
  knownFiles: ReadonlySet<string>;
}

export interface PyResolution {
  resolved: boolean;
  isExternal: boolean;
  resolvedPath?: string;
  packageName?: string;
}

export interface PyTarget {
  /** Dotted module path without leading dots. */
  module: string;
  /** Leading-dot count (0 = absolute). */
  level: number;
}

/**
 * Resolves a Python import target to an internal file (`<mod>.py` or
 * `<mod>/__init__.py`) or marks it external.
 *
 * - relative (`level > 0`) targets resolve against the importer's package,
 *   walking up one package per extra dot;
 * - absolute targets resolve from the repo root and a `src/` source root;
 * - unresolved absolute targets are reported as external packages.
 */
export function resolvePythonImport(
  importerPath: string,
  target: PyTarget,
  context: PyResolverContext,
): PyResolution {
  const moduleSegments = target.module.length > 0 ? target.module.split('.') : [];

  if (target.level > 0) {
    let baseDir = path.posix.dirname(toPosix(importerPath));
    for (let i = 1; i < target.level; i += 1) baseDir = path.posix.dirname(baseDir);
    if (baseDir === '.') baseDir = '';

    const candidateBase = path.posix.join(baseDir, ...moduleSegments);
    const resolved = resolveModuleFile(candidateBase, context.knownFiles);
    return resolved
      ? { resolved: true, isExternal: false, resolvedPath: resolved }
      : { resolved: false, isExternal: false };
  }

  for (const root of SOURCE_ROOTS) {
    const candidateBase = path.posix.join(root, ...moduleSegments);
    const resolved = resolveModuleFile(candidateBase, context.knownFiles);
    if (resolved) return { resolved: true, isExternal: false, resolvedPath: resolved };
  }

  return {
    resolved: false,
    isExternal: true,
    packageName: moduleSegments[0] ?? target.module,
  };
}

/** Tries `<base>.py` then `<base>/__init__.py` (and `.pyi`) against known files. */
function resolveModuleFile(
  base: string,
  knownFiles: ReadonlySet<string>,
): string | undefined {
  const normalized = base.replace(/^\.\//, '');
  for (const ext of ['.py', '.pyi']) {
    const file = `${normalized}${ext}`;
    if (knownFiles.has(file)) return file;
  }
  for (const ext of ['.py', '.pyi']) {
    const init = path.posix.join(normalized, `__init__${ext}`);
    if (knownFiles.has(init)) return init;
  }
  return undefined;
}
