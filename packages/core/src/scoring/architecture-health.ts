import type { ScoringConfig } from '../config/schema.js';
import type {
  ArchitectureHealthScore,
  Finding,
  Grade,
  ScoreFactor,
} from '../domain/types.js';
import { RULE_IDS } from '../policy/types.js';

/** Points deducted per occurrence, before per-category caps (TDD §21.1). */
export const PENALTY_PER_ITEM = {
  boundaryError: 10,
  boundaryWarning: 5,
  cycle: 5,
  criticalFileWithoutTests: 3,
  highCoupling: 2,
} as const;

/**
 * Computes a deterministic architecture health score (0-100) and grade.
 *
 * Starts at 100 and subtracts per-category penalties, each capped by the
 * corresponding configured weight, so the weights act as the maximum impact a
 * category can have. Returns the non-zero factors for transparency.
 */
export function calculateArchitectureHealth(
  findings: readonly Finding[],
  scoring: ScoringConfig,
): ArchitectureHealthScore {
  const weights = scoring.weights;
  const count = (predicate: (f: Finding) => boolean): number =>
    findings.filter(predicate).length;

  const boundaryErrors = count(
    (f) => f.ruleId === RULE_IDS.boundary && f.severity === 'error',
  );
  const boundaryWarnings = count(
    (f) => f.ruleId === RULE_IDS.boundary && f.severity === 'warning',
  );
  const cycles = count((f) => f.ruleId === RULE_IDS.cycle);
  const criticalWithoutTests = count((f) => f.ruleId === RULE_IDS.criticalPathTest);
  const highCoupling = count((f) => f.ruleId === RULE_IDS.highCoupling);
  const missingAgentContext = count((f) => f.ruleId === RULE_IDS.missingAgentContext);

  const factors: ScoreFactor[] = [];

  const addFactor = (name: string, raw: number, cap: number, explanation: string) => {
    const impact = Math.min(raw, cap);
    if (impact > 0) factors.push({ name, impact: -impact, explanation });
  };

  addFactor(
    'Boundary violations',
    boundaryErrors * PENALTY_PER_ITEM.boundaryError +
      boundaryWarnings * PENALTY_PER_ITEM.boundaryWarning,
    weights.boundaryViolations,
    `${boundaryErrors} error and ${boundaryWarnings} warning boundary violation(s).`,
  );
  addFactor(
    'Circular dependencies',
    cycles * PENALTY_PER_ITEM.cycle,
    weights.cycles,
    `${cycles} circular dependency group(s).`,
  );
  addFactor(
    'Critical files without tests',
    criticalWithoutTests * PENALTY_PER_ITEM.criticalFileWithoutTests,
    weights.criticalFilesWithoutTests,
    `${criticalWithoutTests} critical-path file(s) without related tests.`,
  );
  addFactor(
    'Highly coupled files',
    highCoupling * PENALTY_PER_ITEM.highCoupling,
    weights.highCoupling,
    `${highCoupling} highly coupled file(s).`,
  );
  if (missingAgentContext > 0) {
    addFactor(
      'Missing agent context',
      weights.missingAgentContext,
      weights.missingAgentContext,
      'Configured agent-context files are missing.',
    );
  }

  const totalPenalty = factors.reduce((sum, f) => sum - f.impact, 0);
  const score = clamp(Math.round(100 - totalPenalty), 0, 100);

  return { score, grade: toGrade(score), factors };
}

/** Maps a 0-100 score to a letter grade (TDD §21.2). */
export function toGrade(score: number): Grade {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
