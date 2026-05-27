import { readFileSync } from 'node:fs';
import {
  AnalyzerError,
  type ExternalDependency,
  type ImportEdge,
  type SourceFile,
} from '@axiomap/core';
import { parsePythonImports, type PyRawImport } from './import-parser.js';
import { resolvePythonImport, type PyResolverContext } from './resolver.js';

export interface PyAnalyzeOptions {
  /** Unused for Python; present for AnalyzeFn compatibility. */
  aliases?: Record<string, string>;
  /** Override file reading (used in tests); defaults to reading from disk. */
  readFile?: (absolutePath: string) => string;
}

export interface PyAnalyzeResult {
  files: SourceFile[];
  externalDependencies: ExternalDependency[];
}

/**
 * Analyzes Python files: extracts import statements and resolves each to an
 * internal module file or an external package. For `from pkg import a, b`, both
 * `pkg` and each `pkg.a` submodule are tried, so package-relative submodule
 * imports (`from . import sub`) resolve correctly.
 */
export function analyzePythonFiles(
  files: SourceFile[],
  options: PyAnalyzeOptions = {},
): PyAnalyzeResult {
  const readFile = options.readFile ?? defaultReadFile;
  const context: PyResolverContext = {
    knownFiles: new Set(files.map((f) => f.relativePath)),
  };
  const externalCounts = new Map<string, number>();

  const analyzed = files.map((file): SourceFile => {
    const imports: ImportEdge[] = [];
    for (const raw of parsePythonImports(readFile(file.absolutePath))) {
      imports.push(...edgesFor(file.relativePath, raw, context, externalCounts));
    }
    return { ...file, imports, exports: [] };
  });

  const externalDependencies: ExternalDependency[] = [...externalCounts.entries()]
    .map(([packageName, importedByCount]) => ({ packageName, importedByCount }))
    .sort((a, b) => a.packageName.localeCompare(b.packageName));

  return { files: analyzed, externalDependencies };
}

function edgesFor(
  from: string,
  raw: PyRawImport,
  context: PyResolverContext,
  externalCounts: Map<string, number>,
): ImportEdge[] {
  const rawSpecifier = '.'.repeat(raw.level) + raw.module;

  const targets =
    raw.kind === 'import'
      ? [{ module: raw.module, level: 0 }]
      : [
          { module: raw.module, level: raw.level },
          ...raw.names
            .filter((name) => name !== '*')
            .map((name) => ({
              module: raw.module ? `${raw.module}.${name}` : name,
              level: raw.level,
            })),
        ];

  const internalPaths = new Set<string>();
  let externalPackage: string | undefined;
  for (const target of targets) {
    const resolution = resolvePythonImport(from, target, context);
    if (resolution.resolved && resolution.resolvedPath) {
      internalPaths.add(resolution.resolvedPath);
    } else if (resolution.isExternal && resolution.packageName && !externalPackage) {
      externalPackage = resolution.packageName;
    }
  }

  if (internalPaths.size > 0) {
    return [...internalPaths].sort().map((resolvedPath) => ({
      from,
      to: resolvedPath,
      rawSpecifier,
      resolvedPath,
      kind: 'static',
      isExternal: false,
    }));
  }

  if (externalPackage) {
    externalCounts.set(externalPackage, (externalCounts.get(externalPackage) ?? 0) + 1);
    return [
      {
        from,
        to: rawSpecifier,
        rawSpecifier,
        kind: 'static',
        isExternal: true,
        packageName: externalPackage,
      },
    ];
  }

  // Unresolved internal (e.g. a relative import to a missing/excluded module).
  return [{ from, to: rawSpecifier, rawSpecifier, kind: 'static', isExternal: false }];
}

function defaultReadFile(absolutePath: string): string {
  try {
    return readFileSync(absolutePath, 'utf8');
  } catch (error) {
    throw new AnalyzerError(`Failed to read Python file: ${absolutePath}`, {
      cause: error,
    });
  }
}
