import type { AxioMapConfig } from '../config/schema.js';
import type { PrRiskScore, RepositorySnapshot, RiskLevel } from '../domain/types.js';
import { GraphIndex } from '../graph/dependency-graph.js';
import { createMatcher } from '../glob.js';
import { RULE_IDS } from '../policy/types.js';
import { DEFAULT_HIGH_COUPLING_THRESHOLD } from '../policy/high-coupling-rule.js';

/** Points added per risk factor (TDD §22.2). */
export const RISK_POINTS = {
  criticalPath: 30,
  boundaryViolation: 25,
  highInbound: 20,
  packageManifest: 15,
  migration: 15,
  criticalWithoutTests: 10,
} as const;

export interface PrRiskInput {
  config: AxioMapConfig;
  snapshot: RepositorySnapshot;
  changedFiles: string[];
  highCouplingThreshold?: number;
}

/**
 * Computes a PR risk score (0-100) and level from the set of changed files and
 * the current snapshot. v0.1 evaluates risk against a single (head) snapshot
 * rather than diffing two snapshots (TDD §16.6, §22).
 */
export function calculatePrRisk(input: PrRiskInput): PrRiskScore {
  const { config, snapshot, changedFiles } = input;
  const threshold = input.highCouplingThreshold ?? DEFAULT_HIGH_COUPLING_THRESHOLD;
  const changed = new Set(changedFiles);
  const index = new GraphIndex(snapshot.graph);

  const reasons: string[] = [];
  let score = 0;

  const matchesCritical = createMatcher(config.criticalPaths.map((c) => c.path));
  const isTest = createMatcher(config.tests.patterns);

  const criticalTouched = changedFiles.filter(
    (f) => matchesCritical(f) && !isTest(f),
  );
  if (criticalTouched.length > 0) {
    score += RISK_POINTS.criticalPath;
    reasons.push(`Touches critical path: ${criticalTouched.join(', ')}`);
  }

  const boundaryFindings = snapshot.findings.filter(
    (f) => f.ruleId === RULE_IDS.boundary && f.evidence.some((e) => e.file && changed.has(e.file)),
  );
  if (boundaryFindings.length > 0) {
    score += RISK_POINTS.boundaryViolation;
    reasons.push(`Boundary violation in changed files (${boundaryFindings.length}).`);
  }

  const highInbound = changedFiles.filter((f) => index.inboundDegree(f) > threshold);
  if (highInbound.length > 0) {
    score += RISK_POINTS.highInbound;
    reasons.push(`Changes high-impact file(s): ${highInbound.join(', ')}`);
  }

  if (changedFiles.some((f) => baseName(f) === 'package.json')) {
    score += RISK_POINTS.packageManifest;
    reasons.push('Changes a package manifest.');
  }

  if (changedFiles.some((f) => /(^|\/)migrations?\//i.test(f))) {
    score += RISK_POINTS.migration;
    reasons.push('Changes a database migration.');
  }

  const testChanged = changedFiles.some((f) => isTest(f));
  if (criticalTouched.length > 0 && !testChanged) {
    score += RISK_POINTS.criticalWithoutTests;
    reasons.push('No related tests changed alongside critical code.');
  }

  score = Math.min(score, 100);

  return {
    risk: toRiskLevel(score),
    score,
    reasons,
    changedFiles,
    findings: boundaryFindings,
  };
}

/** Maps a 0-100 risk score to a level (TDD §22.3). */
export function toRiskLevel(score: number): RiskLevel {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

function baseName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}
