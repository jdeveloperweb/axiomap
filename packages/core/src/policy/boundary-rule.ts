import { createMatcher } from '../glob.js';
import type { Finding } from '../domain/types.js';
import { RULE_IDS, type PolicyContext, type PolicyRule } from './types.js';

/**
 * Detects imports that cross a forbidden architectural boundary. For each
 * configured boundary, any edge whose source matches `from` and whose target
 * matches one of `cannotImport` produces a finding with the configured
 * severity (TDD §20.2).
 */
export const boundaryRule: PolicyRule = {
  id: RULE_IDS.boundary,
  run({ config, graph }: PolicyContext): Finding[] {
    const findings: Finding[] = [];

    for (const boundary of config.architecture.boundaries) {
      const matchesFrom = createMatcher(boundary.from);
      const matchesForbidden = createMatcher(boundary.cannotImport);

      for (const edge of graph.edges) {
        if (!matchesFrom(edge.from)) continue;
        if (!matchesForbidden(edge.to)) continue;

        findings.push({
          id: `${RULE_IDS.boundary}:${boundary.id}:${edge.from}->${edge.to}`,
          ruleId: RULE_IDS.boundary,
          title: 'Architecture boundary violation',
          description:
            boundary.description ??
            `Files matching "${boundary.from}" must not import "${boundary.cannotImport.join(
              '", "',
            )}".`,
          severity: boundary.severity,
          category: 'architecture',
          evidence: [
            {
              file: edge.from,
              message: `${edge.from} imports ${edge.to}`,
            },
          ],
          recommendation:
            'Invert the dependency or move the shared code to a lower-level module that both layers may depend on.',
        });
      }
    }

    return findings;
  },
};
