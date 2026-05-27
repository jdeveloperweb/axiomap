import { describe, expect, it } from 'vitest';
import {
  buildGraph,
  buildModules,
  calculateArchitectureHealth,
  detectCycles,
  GraphIndex,
  parseConfigObject,
  renderAgentsMd,
  renderArchitectureMd,
  renderCodebaseMap,
  renderCopilotInstructions,
  runPolicies,
  type ImportEdge,
  type ScanResult,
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

function buildResult(): ScanResult {
  const config = parseConfigObject({
    project: { name: 'demo-service' },
    modules: [
      { name: 'domain', path: 'src/domain', tags: ['core'] },
      { name: 'http', path: 'src/http', tags: ['adapter'] },
      { name: 'payments', path: 'src/payments', tags: ['critical'] },
    ],
    architecture: {
      boundaries: [
        {
          id: 'domain-no-http',
          description: 'Domain cannot import HTTP',
          from: 'src/domain/**',
          cannotImport: ['src/http/**'],
          severity: 'error',
        },
      ],
    },
    criticalPaths: [{ path: 'src/payments/**', reason: 'Payment processing' }],
    agent: { instructions: { packageManager: 'pnpm' } },
  });

  const files = [
    file('src/domain/order.ts', [edge('src/domain/order.ts', 'src/http/request.ts')]),
    file('src/http/request.ts'),
    file('src/payments/processor.ts', [edge('src/payments/processor.ts', 'src/domain/order.ts')]),
  ];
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
  const health = calculateArchitectureHealth(findings, config.scoring);

  return {
    config,
    health,
    snapshot: {
      rootPath: '/repo',
      packageManager: 'pnpm',
      languageProfiles: [{ language: 'typescript', fileCount: files.length }],
      files,
      modules,
      graph,
      cycles,
      externalDependencies: [{ packageName: 'zod', importedByCount: 2 }],
      findings,
      metrics: {
        filesAnalyzed: files.length,
        modulesDetected: modules.length,
        edgesDetected: graph.edges.length,
        circularDependencies: cycles.length,
        boundaryViolations: findings.filter((f) => f.ruleId === 'architecture-boundary').length,
        criticalFilesWithoutTests: findings.filter((f) => f.ruleId === 'critical-path-test')
          .length,
      },
      generatedAt: '2026-01-01T00:00:00.000Z',
    },
  };
}

const result = buildResult();

describe('renderAgentsMd', () => {
  const md = renderAgentsMd(result);

  it('includes commands, boundaries and critical paths', () => {
    expect(md).toContain('# AGENTS.md');
    expect(md).toContain('pnpm test');
    expect(md).toContain('`src/domain/**` must not import `src/http/**`');
    expect(md).toContain('Payment processing');
  });

  it('matches the snapshot', () => {
    expect(md).toMatchSnapshot();
  });
});

describe('renderCopilotInstructions', () => {
  it('matches the snapshot', () => {
    expect(renderCopilotInstructions(result)).toMatchSnapshot();
  });
});

describe('renderCodebaseMap', () => {
  const md = renderCodebaseMap(result);

  it('lists modules and external dependencies', () => {
    expect(md).toContain('# Codebase Map');
    expect(md).toContain('### domain');
    expect(md).toContain('zod (2 import(s))');
  });

  it('matches the snapshot', () => {
    expect(md).toMatchSnapshot();
  });
});

describe('renderArchitectureMd', () => {
  const md = renderArchitectureMd(result);

  it('lists boundaries and risks', () => {
    expect(md).toContain('# Architecture');
    expect(md).toContain('domain-no-http');
    expect(md).toContain('boundary violation');
  });

  it('matches the snapshot', () => {
    expect(md).toMatchSnapshot();
  });
});
