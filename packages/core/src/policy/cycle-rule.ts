import type { Finding } from '../domain/types.js';
import { RULE_IDS, type PolicyContext, type PolicyRule } from './types.js';

/**
 * Reports circular dependencies. When cycle checking is enabled and the number
 * of cycles exceeds `cycles.maxAllowed`, each cycle becomes a finding with the
 * configured severity (TDD §19).
 */
export const cycleRule: PolicyRule = {
  id: RULE_IDS.cycle,
  run({ config, cycles }: PolicyContext): Finding[] {
    if (!config.cycles.enabled) return [];
    if (cycles.length <= config.cycles.maxAllowed) return [];

    return cycles.map((cycle) => ({
      id: `${RULE_IDS.cycle}:${cycle.id}`,
      ruleId: RULE_IDS.cycle,
      title: 'Circular dependency detected',
      description: `A circular dependency exists between ${cycle.files.length} files.`,
      severity: config.cycles.severity,
      category: 'dependency',
      evidence: cycle.edges.map((edge) => ({ message: edge })),
      recommendation:
        'Extract the shared types or behavior into a lower-level module that both files can depend on.',
    }));
  },
};
