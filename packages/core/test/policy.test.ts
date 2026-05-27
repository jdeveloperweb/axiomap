import { describe, expect, it } from 'vitest';
import {
  buildGraph,
  buildModules,
  detectCycles,
  GraphIndex,
  RULE_IDS,
  boundaryRule,
  cycleRule,
  criticalPathTestRule,
  createHighCouplingRule,
  missingAgentContextRule,
  parseConfigObject,
  runPolicies,
  type ImportEdge,
  type PolicyContext,
  type AxioMapConfig,
  type SourceFile,
} from '../src/index.js';

function edge(from: string, to: string): ImportEdge {
  return { from, to, rawSpecifier: `./${to}`, resolvedPath: to, kind: 'static', isExternal: false };
}

function file(
  relativePath: string,
  imports: ImportEdge[] = [],
  kind: SourceFile['kind'] = 'source',
): SourceFile {
  return {
    id: relativePath,
    absolutePath: `/repo/${relativePath}`,
    relativePath,
    extension: '.ts',
    language: 'typescript',
    kind,
    sizeBytes: 1,
    imports,
    tags: [],
  };
}

function context(files: SourceFile[], config: AxioMapConfig): PolicyContext {
  const graph = buildGraph(files);
  return {
    config,
    files,
    graph,
    graphIndex: new GraphIndex(graph),
    cycles: detectCycles(graph),
    modules: buildModules(files, graph, config.modules),
  };
}

describe('boundaryRule', () => {
  const config = parseConfigObject({
    project: { name: 'x' },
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
  });

  it('detects a forbidden domain -> http import', () => {
    const files = [
      file('src/domain/order.ts', [edge('src/domain/order.ts', 'src/http/request.ts')]),
      file('src/http/request.ts'),
    ];
    const findings = boundaryRule.run(context(files, config));
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ ruleId: RULE_IDS.boundary, severity: 'error' });
    expect(findings[0]?.evidence[0]?.file).toBe('src/domain/order.ts');
  });

  it('does not flag a permitted import', () => {
    const files = [
      file('src/domain/order.ts', [edge('src/domain/order.ts', 'src/domain/money.ts')]),
      file('src/domain/money.ts'),
    ];
    expect(boundaryRule.run(context(files, config))).toEqual([]);
  });
});

describe('cycleRule', () => {
  it('reports each cycle when enabled', () => {
    const config = parseConfigObject({ project: { name: 'x' } });
    const files = [
      file('a.ts', [edge('a.ts', 'b.ts')]),
      file('b.ts', [edge('b.ts', 'a.ts')]),
    ];
    const findings = cycleRule.run(context(files, config));
    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe('warning');
  });

  it('respects cycles.enabled = false', () => {
    const config = parseConfigObject({
      project: { name: 'x' },
      cycles: { enabled: false },
    });
    const files = [
      file('a.ts', [edge('a.ts', 'b.ts')]),
      file('b.ts', [edge('b.ts', 'a.ts')]),
    ];
    expect(cycleRule.run(context(files, config))).toEqual([]);
  });
});

describe('criticalPathTestRule', () => {
  const config = parseConfigObject({
    project: { name: 'x' },
    criticalPaths: [{ path: 'src/payments/**', reason: 'Payments' }],
  });

  it('flags a critical file with no related test', () => {
    const files = [file('src/payments/processor.ts')];
    const findings = criticalPathTestRule.run(context(files, config));
    expect(findings).toHaveLength(1);
    expect(findings[0]?.ruleId).toBe(RULE_IDS.criticalPathTest);
  });

  it('does not flag when a test imports the critical file', () => {
    const files = [
      file('src/payments/processor.ts'),
      file(
        'src/payments/processor.test.ts',
        [edge('src/payments/processor.test.ts', 'src/payments/processor.ts')],
        'test',
      ),
    ];
    expect(criticalPathTestRule.run(context(files, config))).toEqual([]);
  });
});

describe('createHighCouplingRule', () => {
  it('flags files whose inbound degree exceeds the threshold', () => {
    const importers = Array.from({ length: 3 }, (_, i) =>
      file(`src/f${i}.ts`, [edge(`src/f${i}.ts`, 'src/hub.ts')]),
    );
    const files = [file('src/hub.ts'), ...importers];
    const config = parseConfigObject({ project: { name: 'x' } });
    const rule = createHighCouplingRule({ threshold: 2 });
    const findings = rule.run(context(files, config));
    expect(findings.map((f) => f.evidence[0]?.file)).toEqual(['src/hub.ts']);
  });
});

describe('missingAgentContextRule', () => {
  const config = parseConfigObject({ project: { name: 'x' } });

  it('flags missing AGENTS.md and copilot instructions when enabled', () => {
    const ctx = {
      ...context([], config),
      agentContext: { agentsMdExists: false, copilotInstructionsExists: false },
    };
    expect(missingAgentContextRule.run(ctx)).toHaveLength(2);
  });

  it('is a no-op without agentContext facts', () => {
    expect(missingAgentContextRule.run(context([], config))).toEqual([]);
  });
});

describe('runPolicies', () => {
  it('aggregates and sorts findings by severity', () => {
    const config = parseConfigObject({
      project: { name: 'x' },
      criticalPaths: [{ path: 'src/payments/**', reason: 'Payments' }],
      architecture: {
        boundaries: [
          { id: 'b', from: 'src/domain/**', cannotImport: ['src/http/**'], severity: 'error' },
        ],
      },
    });
    const files = [
      file('src/domain/order.ts', [edge('src/domain/order.ts', 'src/http/request.ts')]),
      file('src/http/request.ts'),
      file('src/payments/processor.ts'),
    ];
    const findings = runPolicies(context(files, config));
    expect(findings.length).toBeGreaterThanOrEqual(2);
    expect(findings[0]?.severity).toBe('error');
  });
});
