import { describe, expect, it } from 'vitest';
import {
  calculateArchitectureHealth,
  parseConfigObject,
  RULE_IDS,
  toGrade,
  type Finding,
  type Severity,
} from '../src/index.js';

const scoring = parseConfigObject({ project: { name: 'x' } }).scoring;

function finding(ruleId: string, severity: Severity = 'error'): Finding {
  return {
    id: `${ruleId}:${Math.random()}`,
    ruleId,
    title: 't',
    description: 'd',
    severity,
    category: 'architecture',
    evidence: [],
  };
}

describe('calculateArchitectureHealth', () => {
  it('scores a clean repository 100 / grade A', () => {
    const health = calculateArchitectureHealth([], scoring);
    expect(health.score).toBe(100);
    expect(health.grade).toBe('A');
    expect(health.factors).toEqual([]);
  });

  it('penalizes boundary violations', () => {
    const health = calculateArchitectureHealth(
      [finding(RULE_IDS.boundary, 'error'), finding(RULE_IDS.boundary, 'error')],
      scoring,
    );
    expect(health.score).toBe(80); // 2 * 10
    expect(health.factors[0]?.name).toBe('Boundary violations');
  });

  it('caps a category penalty at its configured weight', () => {
    const manyCycles = Array.from({ length: 20 }, () => finding(RULE_IDS.cycle, 'warning'));
    const health = calculateArchitectureHealth(manyCycles, scoring);
    // cycles weight is 20, so the penalty is capped at 20 -> score 80.
    expect(health.score).toBe(80);
  });

  it('never drops below 0', () => {
    const lots = [
      ...Array.from({ length: 10 }, () => finding(RULE_IDS.boundary, 'error')),
      ...Array.from({ length: 10 }, () => finding(RULE_IDS.cycle, 'warning')),
      ...Array.from({ length: 10 }, () => finding(RULE_IDS.criticalPathTest, 'warning')),
      ...Array.from({ length: 10 }, () => finding(RULE_IDS.highCoupling, 'info')),
      finding(RULE_IDS.missingAgentContext, 'warning'),
    ];
    expect(calculateArchitectureHealth(lots, scoring).score).toBe(0);
  });

  it('is deterministic', () => {
    const findings = [finding(RULE_IDS.boundary, 'error')];
    const a = calculateArchitectureHealth(findings, scoring);
    const b = calculateArchitectureHealth(findings, scoring);
    expect(a).toEqual(b);
  });
});

describe('toGrade', () => {
  it('maps scores to grades', () => {
    expect(toGrade(95)).toBe('A');
    expect(toGrade(85)).toBe('B');
    expect(toGrade(72)).toBe('C');
    expect(toGrade(65)).toBe('D');
    expect(toGrade(40)).toBe('F');
  });
});
