import type { Finding, Severity } from '../domain/types.js';
import { boundaryRule } from './boundary-rule.js';
import { cycleRule } from './cycle-rule.js';
import { criticalPathTestRule } from './critical-path-rule.js';
import { highCouplingRule } from './high-coupling-rule.js';
import { missingAgentContextRule } from './missing-agent-context-rule.js';
import type { PolicyContext, PolicyRule } from './types.js';

/** The default set of v0.1 policy rules. */
export const DEFAULT_RULES: readonly PolicyRule[] = [
  boundaryRule,
  cycleRule,
  criticalPathTestRule,
  highCouplingRule,
  missingAgentContextRule,
];

const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

/**
 * Runs the given rules against the context and returns all findings, sorted
 * deterministically by severity, then rule id, then finding id.
 */
export function runPolicies(
  context: PolicyContext,
  rules: readonly PolicyRule[] = DEFAULT_RULES,
): Finding[] {
  const findings: Finding[] = [];
  for (const rule of rules) {
    findings.push(...rule.run(context));
  }

  findings.sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      a.ruleId.localeCompare(b.ruleId) ||
      a.id.localeCompare(b.id),
  );
  return findings;
}
