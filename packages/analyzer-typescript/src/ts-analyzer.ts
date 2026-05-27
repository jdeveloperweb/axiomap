import { readFileSync } from 'node:fs';
import {
  AnalyzerError,
  type ExternalDependency,
  type ImportEdge,
  type SourceFile,
} from '@axiomap/core';
import { parseModule } from './import-parser.js';
import { resolveImport, type ResolverContext } from './resolver.js';

export interface AnalyzeOptions {
  /** tsconfig-style aliases from configuration. */
  aliases?: Record<string, string>;
  /** Override file reading (used in tests); defaults to reading from disk. */
  readFile?: (absolutePath: string) => string;
}

export interface AnalyzeResult {
  /** Input files with `imports`/`exports` populated. */
  files: SourceFile[];
  /** External packages imported across the repository, with usage counts. */
  externalDependencies: ExternalDependency[];
}

/**
 * Analyzes discovered source files: extracts import/export edges and resolves
 * each specifier to an internal file or an external package.
 *
 * Files whose language is not TypeScript/JavaScript are passed through with no
 * import edges. The function is deterministic: external dependencies are
 * returned sorted by package name.
 */
export function analyzeFiles(
  files: SourceFile[],
  options: AnalyzeOptions = {},
): AnalyzeResult {
  const readFile = options.readFile ?? defaultReadFile;
  const context: ResolverContext = {
    knownFiles: new Set(files.map((f) => f.relativePath)),
    ...(options.aliases ? { aliases: options.aliases } : {}),
  };

  const externalCounts = new Map<string, number>();

  const analyzed = files.map((file): SourceFile => {
    if (file.language === 'unknown') {
      return { ...file, imports: [], exports: [] };
    }

    const { imports: rawImports, exports } = parseModule(
      file.relativePath,
      readFile(file.absolutePath),
    );

    const imports: ImportEdge[] = rawImports.map((raw): ImportEdge => {
      const resolution = resolveImport(file.relativePath, raw.rawSpecifier, context);

      if (resolution.isExternal && resolution.packageName) {
        externalCounts.set(
          resolution.packageName,
          (externalCounts.get(resolution.packageName) ?? 0) + 1,
        );
        return {
          from: file.relativePath,
          to: raw.rawSpecifier,
          rawSpecifier: raw.rawSpecifier,
          kind: raw.kind,
          isExternal: true,
          packageName: resolution.packageName,
        };
      }

      if (resolution.resolved && resolution.resolvedPath) {
        return {
          from: file.relativePath,
          to: resolution.resolvedPath,
          rawSpecifier: raw.rawSpecifier,
          resolvedPath: resolution.resolvedPath,
          kind: raw.kind,
          isExternal: false,
        };
      }

      // Unresolved internal import (e.g. points to a missing/excluded file).
      return {
        from: file.relativePath,
        to: raw.rawSpecifier,
        rawSpecifier: raw.rawSpecifier,
        kind: raw.kind,
        isExternal: false,
      };
    });

    return { ...file, imports, exports };
  });

  const externalDependencies: ExternalDependency[] = [...externalCounts.entries()]
    .map(([packageName, importedByCount]) => ({ packageName, importedByCount }))
    .sort((a, b) => a.packageName.localeCompare(b.packageName));

  return { files: analyzed, externalDependencies };
}

function defaultReadFile(absolutePath: string): string {
  try {
    return readFileSync(absolutePath, 'utf8');
  } catch (error) {
    throw new AnalyzerError(`Failed to read source file: ${absolutePath}`, {
      cause: error,
    });
  }
}
