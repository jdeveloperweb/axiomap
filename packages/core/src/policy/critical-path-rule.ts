import { createMatcher } from '../glob.js';
import type { Finding, SourceFile } from '../domain/types.js';
import { RULE_IDS, type PolicyContext, type PolicyRule } from './types.js';

/**
 * Flags critical-path source files that have no related test. A file is
 * considered covered when a test file imports it, or when a test file shares
 * its base name (e.g. `processor.test.ts` covers `processor.ts`). Honors
 * `tests.requireTestsForCriticalPaths` (TDD §20.2).
 */
export const criticalPathTestRule: PolicyRule = {
  id: RULE_IDS.criticalPathTest,
  run({ config, files, graphIndex }: PolicyContext): Finding[] {
    if (!config.tests.requireTestsForCriticalPaths) return [];
    if (config.criticalPaths.length === 0) return [];

    const matchers = config.criticalPaths.map((c) => ({
      reason: c.reason,
      path: c.path,
      match: createMatcher(c.path),
    }));

    const kindById = new Map(files.map((f) => [f.relativePath, f.kind]));
    const testBaseNames = new Set(
      files.filter((f) => f.kind === 'test').map((f) => baseName(f.relativePath)),
    );

    const findings: Finding[] = [];
    for (const file of files) {
      if (file.kind === 'test') continue;
      const matched = matchers.find((m) => m.match(file.relativePath));
      if (!matched) continue;

      if (isCovered(file, kindById, graphIndex, testBaseNames)) continue;

      findings.push({
        id: `${RULE_IDS.criticalPathTest}:${file.relativePath}`,
        ruleId: RULE_IDS.criticalPathTest,
        title: 'Critical file without tests',
        description: `${file.relativePath} is on a critical path${
          matched.reason ? ` (${matched.reason})` : ''
        } but has no related test.`,
        severity: 'warning',
        category: 'testing',
        evidence: [{ file: file.relativePath, message: 'No related test file found.' }],
        recommendation:
          'Add a unit or integration test that exercises this file before changing it.',
      });
    }

    return findings;
  },
};

function isCovered(
  file: SourceFile,
  kindById: ReadonlyMap<string, SourceFile['kind']>,
  graphIndex: PolicyContext['graphIndex'],
  testBaseNames: ReadonlySet<string>,
): boolean {
  const importedByTest = graphIndex
    .dependents(file.relativePath)
    .some((dependent) => kindById.get(dependent) === 'test');
  if (importedByTest) return true;

  return testBaseNames.has(baseName(file.relativePath));
}

/** Leading name segment: `src/payments/processor.test.ts` -> `processor`. */
function baseName(path: string): string {
  const file = path.slice(path.lastIndexOf('/') + 1);
  const dot = file.indexOf('.');
  return dot === -1 ? file : file.slice(0, dot);
}
