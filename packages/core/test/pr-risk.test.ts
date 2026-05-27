import { describe, expect, it } from 'vitest';
import {
  buildGraph,
  buildModules,
  calculatePrRisk,
  detectCycles,
  GraphIndex,
  getChangedFiles,
  parseConfigObject,
  runPolicies,
  toRiskLevel,
  type ImportEdge,
  type AxioMapConfig,
  type RepositorySnapshot,
  type SourceFile,
} from '../src/index.js';

function edge(from: string, to: string): ImportEdge {
  return { from, to, rawSpecifier: `./${to}`, resolvedPath: to, kind: 'static', isExternal: false };
}

function file(relativePath: string, imports: ImportEdge[] = []): SourceFile {
  return {
    id: relativePath,
    absolutePath: `/repo/${relativePath}`,
    relativePath,
    extension: '.ts',
    language: 'typescript',
    kind: relativePath.includes('.test.') ? 'test' : 'source',
    sizeBytes: 1,
    imports,
    tags: [],
  };
}

function snapshotOf(files: SourceFile[], config: AxioMapConfig): RepositorySnapshot {
  const graph = buildGraph(files);
  const cycles = detectCycles(graph);
  const modules = buildModules(files, graph, config.modules);
  const findings = runPolicies({
    config,
    files,
    graph,
    graphIndex: new GraphIndex(graph),
    cycles,
    modules,
  });
  return {
    rootPath: '/repo',
    packageManager: 'pnpm',
    languageProfiles: [{ language: 'typescript', fileCount: files.length }],
    files,
    modules,
    graph,
    cycles,
    externalDependencies: [],
    findings,
    metrics: {
      filesAnalyzed: files.length,
      modulesDetected: modules.length,
      edgesDetected: graph.edges.length,
      circularDependencies: cycles.length,
      boundaryViolations: findings.filter((f) => f.ruleId === 'architecture-boundary').length,
      criticalFilesWithoutTests: 0,
    },
    generatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('getChangedFiles', () => {
  it('parses, trims, normalizes and sorts git output', () => {
    const run = (args: string[]): string => {
      expect(args).toEqual(['diff', '--name-only', 'main...HEAD']);
      return 'src/b.ts\r\nsrc/a.ts\n\n';
    };
    const files = getChangedFiles({ rootPath: '/repo', base: 'main', head: 'HEAD', run });
    expect(files).toEqual(['src/a.ts', 'src/b.ts']);
  });

  it('wraps git failures in a AxioMapError', () => {
    const run = (): string => {
      throw new Error('not a git repo');
    };
    expect(() =>
      getChangedFiles({ rootPath: '/repo', base: 'main', head: 'HEAD', run }),
    ).toThrow(expect.objectContaining({ code: 'GIT_DIFF_FAILED' }));
  });
});

describe('calculatePrRisk', () => {
  const config = parseConfigObject({
    project: { name: 'x' },
    criticalPaths: [{ path: 'src/payments/**', reason: 'Payments' }],
    architecture: {
      boundaries: [
        { id: 'b', from: 'src/domain/**', cannotImport: ['src/http/**'], severity: 'error' },
      ],
    },
  });

  it('scores low risk for an unremarkable change', () => {
    const snapshot = snapshotOf([file('src/utils/math.ts')], config);
    const risk = calculatePrRisk({ config, snapshot, changedFiles: ['src/utils/math.ts'] });
    expect(risk.risk).toBe('low');
    expect(risk.score).toBe(0);
  });

  it('adds risk for touching a critical path without tests', () => {
    const snapshot = snapshotOf([file('src/payments/processor.ts')], config);
    const risk = calculatePrRisk({
      config,
      snapshot,
      changedFiles: ['src/payments/processor.ts'],
    });
    // +30 critical path, +10 no tests changed alongside critical code.
    expect(risk.score).toBe(40);
    expect(risk.risk).toBe('medium');
    expect(risk.reasons.join(' ')).toMatch(/critical path/i);
  });

  it('adds risk for a boundary violation in a changed file', () => {
    const files = [
      file('src/domain/order.ts', [edge('src/domain/order.ts', 'src/http/request.ts')]),
      file('src/http/request.ts'),
    ];
    const snapshot = snapshotOf(files, config);
    const risk = calculatePrRisk({
      config,
      snapshot,
      changedFiles: ['src/domain/order.ts'],
    });
    expect(risk.score).toBeGreaterThanOrEqual(25);
    expect(risk.findings.length).toBe(1);
  });

  it('adds risk for changing a package manifest', () => {
    const snapshot = snapshotOf([file('src/a.ts')], config);
    const risk = calculatePrRisk({ config, snapshot, changedFiles: ['package.json'] });
    expect(risk.score).toBe(15);
  });
});

describe('toRiskLevel', () => {
  it('maps scores to bands', () => {
    expect(toRiskLevel(0)).toBe('low');
    expect(toRiskLevel(30)).toBe('medium');
    expect(toRiskLevel(60)).toBe('high');
    expect(toRiskLevel(80)).toBe('critical');
  });
});
