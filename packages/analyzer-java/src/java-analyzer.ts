import { readFileSync } from 'node:fs';
import {
  AnalyzerError,
  type ExternalDependency,
  type ImportEdge,
  type SourceFile,
} from '@axiomap/core';
import { parseJavaFile } from './import-parser.js';
import { resolveJavaImport, type JavaResolverContext } from './resolver.js';

export interface JavaAnalyzeOptions {
  /** Unused for Java; present for AnalyzeFn compatibility. */
  aliases?: Record<string, string>;
  /** Override file reading (used in tests); defaults to reading from disk. */
  readFile?: (absolutePath: string) => string;
}

export interface JavaAnalyzeResult {
  files: SourceFile[];
  externalDependencies: ExternalDependency[];
}

/**
 * Analyzes Java files: extracts `import` statements and resolves each to an
 * internal class file or an external package. Wildcard imports fan out to the
 * internal classes in the package. Same-package references without an explicit
 * import are not tracked (a documented v0.1 limitation).
 */
export function analyzeJavaFiles(
  files: SourceFile[],
  options: JavaAnalyzeOptions = {},
): JavaAnalyzeResult {
  const readFile = options.readFile ?? defaultReadFile;
  const context: JavaResolverContext = {
    knownFiles: new Set(files.map((f) => f.relativePath)),
  };
  const externalCounts = new Map<string, number>();

  const analyzed = files.map((file): SourceFile => {
    const { imports: rawImports } = parseJavaFile(readFile(file.absolutePath));
    const imports: ImportEdge[] = [];

    for (const raw of rawImports) {
      const rawSpecifier = `${raw.path}${raw.wildcard ? '.*' : ''}`;
      const resolution = resolveJavaImport(raw, context);

      if (resolution.resolvedPaths.length > 0) {
        for (const resolvedPath of resolution.resolvedPaths) {
          if (resolvedPath === file.relativePath) continue;
          imports.push({
            from: file.relativePath,
            to: resolvedPath,
            rawSpecifier,
            resolvedPath,
            kind: 'static',
            isExternal: false,
          });
        }
      } else if (resolution.isExternal && resolution.packageName) {
        externalCounts.set(
          resolution.packageName,
          (externalCounts.get(resolution.packageName) ?? 0) + 1,
        );
        imports.push({
          from: file.relativePath,
          to: rawSpecifier,
          rawSpecifier,
          kind: 'static',
          isExternal: true,
          packageName: resolution.packageName,
        });
      }
    }

    return { ...file, imports, exports: [] };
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
    throw new AnalyzerError(`Failed to read Java file: ${absolutePath}`, { cause: error });
  }
}
