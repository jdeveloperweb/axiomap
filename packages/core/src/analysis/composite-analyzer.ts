import type { ExternalDependency, SourceFile } from '../domain/types.js';
import type { AnalyzeFn, AnalyzeResult } from './run-analysis.js';

/**
 * A language analyzer plugged into the registry. It declares the file
 * extensions it owns and an {@link AnalyzeFn} that extracts import edges for
 * those files. Keeping this contract in the core lets new languages be added
 * as separate packages without touching graph/policy/scoring/report code.
 */
export interface LanguageAnalyzer {
  /** Stable language id used in `languages: [...]` config (e.g. `typescript`). */
  id: string;
  /** File extensions (with leading dot) this analyzer handles. */
  extensions: readonly string[];
  analyze: AnalyzeFn;
}

/**
 * Composes several {@link LanguageAnalyzer}s into a single {@link AnalyzeFn}.
 * Each file is routed to the analyzer that owns its extension; files no
 * analyzer claims pass through with no import edges. External dependencies are
 * merged and the file list is returned sorted by path (deterministic).
 */
export function createCompositeAnalyzer(
  analyzers: readonly LanguageAnalyzer[],
): AnalyzeFn {
  const ownerByExt = new Map<string, LanguageAnalyzer>();
  for (const analyzer of analyzers) {
    for (const ext of analyzer.extensions) ownerByExt.set(ext, analyzer);
  }

  return (files, options): AnalyzeResult => {
    const groups = new Map<string, SourceFile[]>();
    const passthrough: SourceFile[] = [];

    for (const file of files) {
      const owner = ownerByExt.get(file.extension);
      if (owner) {
        const group = groups.get(owner.id);
        if (group) group.push(file);
        else groups.set(owner.id, [file]);
      } else {
        passthrough.push({ ...file, imports: [], exports: [] });
      }
    }

    const resultFiles: SourceFile[] = [...passthrough];
    const externalCounts = new Map<string, number>();

    for (const analyzer of analyzers) {
      const subset = groups.get(analyzer.id);
      if (!subset || subset.length === 0) continue;
      const result = analyzer.analyze(subset, options);
      resultFiles.push(...result.files);
      for (const dep of result.externalDependencies) {
        externalCounts.set(
          dep.packageName,
          (externalCounts.get(dep.packageName) ?? 0) + dep.importedByCount,
        );
      }
    }

    resultFiles.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
    const externalDependencies: ExternalDependency[] = [...externalCounts.entries()]
      .map(([packageName, importedByCount]) => ({ packageName, importedByCount }))
      .sort((a, b) => a.packageName.localeCompare(b.packageName));

    return { files: resultFiles, externalDependencies };
  };
}
