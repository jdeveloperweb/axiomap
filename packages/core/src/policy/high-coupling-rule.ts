import type { Finding } from '../domain/types.js';
import { RULE_IDS, type PolicyContext, type PolicyRule } from './types.js';

/** Inbound-degree threshold above which a file is considered highly coupled. */
export const DEFAULT_HIGH_COUPLING_THRESHOLD = 10;

export interface HighCouplingOptions {
  threshold?: number;
}

/**
 * Flags files that many other files depend on (high inbound degree). Such
 * files are change-risk hotspots: editing them ripples widely (TDD §20.2).
 */
export function createHighCouplingRule(
  options: HighCouplingOptions = {},
): PolicyRule {
  const threshold = options.threshold ?? DEFAULT_HIGH_COUPLING_THRESHOLD;
  return {
    id: RULE_IDS.highCoupling,
    run({ graph, graphIndex }: PolicyContext): Finding[] {
      const findings: Finding[] = [];
      for (const node of graph.nodes) {
        const inbound = graphIndex.inboundDegree(node.id);
        if (inbound <= threshold) continue;
        findings.push({
          id: `${RULE_IDS.highCoupling}:${node.id}`,
          ruleId: RULE_IDS.highCoupling,
          title: 'Highly coupled file',
          description: `${node.id} is imported by ${inbound} files (threshold ${threshold}).`,
          severity: 'info',
          category: 'dependency',
          evidence: [{ file: node.id, message: `Inbound dependencies: ${inbound}` }],
          recommendation:
            'Consider splitting responsibilities or stabilizing the public interface of this file.',
        });
      }
      return findings;
    },
  };
}

/** High-coupling rule with the default threshold. */
export const highCouplingRule = createHighCouplingRule();
