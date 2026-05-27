import { describe, expect, it } from 'vitest';
import {
  parseConfigObject,
  renderJsonReport,
  renderMarkdownReport,
  runAnalysis,
  RULE_IDS,
} from '@axiomap/core';
import { fixturePath } from '@axiomap/test-utils';
import { analyzeFiles } from '../src/index.js';

describe('runAnalysis on the boundary-violation fixture', () => {
  const config = parseConfigObject({
    project: { name: 'boundary-violation-ts' },
    include: ['src/**/*.ts'],
    modules: [
      { name: 'domain', path: 'src/domain' },
      { name: 'application', path: 'src/application' },
      { name: 'http', path: 'src/http' },
      { name: 'payments', path: 'src/payments' },
    ],
    architecture: {
      boundaries: [
        {
          id: 'domain-no-http',
          from: 'src/domain/**',
          cannotImport: ['src/http/**'],
          severity: 'error',
        },
      ],
    },
    criticalPaths: [{ path: 'src/payments/**', reason: 'Payment processing' }],
  });

  const result = runAnalysis({
    rootPath: fixturePath('boundary-violation-ts'),
    config,
    analyze: (files, options) => analyzeFiles(files, options),
    respectGitignore: false,
    generatedAt: '2026-01-01T00:00:00.000Z',
  });

  it('discovers the source files and builds graph edges', () => {
    expect(result.snapshot.metrics.filesAnalyzed).toBeGreaterThanOrEqual(6);
    expect(result.snapshot.graph.edges.length).toBeGreaterThan(0);
  });

  it('detects the domain -> http boundary violation', () => {
    const boundary = result.snapshot.findings.filter(
      (f) => f.ruleId === RULE_IDS.boundary,
    );
    expect(boundary).toHaveLength(1);
    expect(boundary[0]?.evidence[0]?.file).toBe('src/domain/order.ts');
  });

  it('flags the payments critical path as untested', () => {
    const critical = result.snapshot.findings.filter(
      (f) => f.ruleId === RULE_IDS.criticalPathTest,
    );
    expect(critical.map((f) => f.evidence[0]?.file)).toContain(
      'src/payments/processor.ts',
    );
  });

  it('does not flag use-case.ts (it has a related test)', () => {
    const critical = result.snapshot.findings.filter(
      (f) => f.ruleId === RULE_IDS.criticalPathTest,
    );
    expect(critical.map((f) => f.evidence[0]?.file)).not.toContain(
      'src/application/use-case.ts',
    );
  });

  it('produces a health score below 100 and valid reports', () => {
    expect(result.health.score).toBeLessThan(100);

    const json = JSON.parse(renderJsonReport(result));
    expect(json.repository.name).toBe('boundary-violation-ts');

    const md = renderMarkdownReport(result);
    expect(md).toContain('# AxioMap Report');
    expect(md).toContain('boundary-violation-ts');
  });
});
