import { describe, expect, it } from 'vitest';
import {
  buildGraph,
  buildModules,
  calculateArchitectureHealth,
  detectCycles,
  GraphIndex,
  parseConfigObject,
  renderJsonReport,
  renderMarkdownReport,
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
    kind: 'source',
    sizeBytes: 1,
    imports,
    tags: [],
  };
}

function buildResult(): ScanResult {
  const config = parseConfigObject({
    project: { name: 'demo-service' },
    modules: [
      { name: 'domain', path: 'src/domain' },
      { name: 'http', path: 'src/http' },
    ],
    architecture: {
      boundaries: [
        { id: 'b', from: 'src/domain/**', cannotImport: ['src/http/**'], severity: 'error' },
      ],
    },
  });
  const files = [
    file('src/domain/order.ts', [edge('src/domain/order.ts', 'src/http/request.ts')]),
    file('src/http/request.ts'),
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
      externalDependencies: [],
      findings,
      metrics: {
        filesAnalyzed: files.length,
        modulesDetected: modules.length,
        edgesDetected: graph.edges.length,
        circularDependencies: cycles.length,
        boundaryViolations: 1,
        criticalFilesWithoutTests: 0,
      },
      generatedAt: '2026-01-01T00:00:00.000Z',
    },
  };
}

describe('renderMarkdownReport', () => {
  const md = renderMarkdownReport(buildResult());

  it('contains the expected sections', () => {
    for (const section of [
      '# AxioMap Report',
      '## Summary',
      '## Architecture Health',
      '## Key Findings',
      '## Boundary Violations',
      '## Cycles',
      '## Recommendations',
    ]) {
      expect(md).toContain(section);
    }
  });

  it('includes project name, health and the boundary violation', () => {
    expect(md).toContain('demo-service');
    expect(md).toContain('90/100 (A)');
    expect(md).toContain('src/domain/order.ts');
  });
});

describe('renderJsonReport', () => {
  it('produces valid, parseable JSON with the expected shape', () => {
    const parsed = JSON.parse(renderJsonReport(buildResult()));
    expect(parsed.version).toBe('1.0');
    expect(parsed.repository.name).toBe('demo-service');
    expect(parsed.scores.health.score).toBe(90);
    expect(Array.isArray(parsed.findings)).toBe(true);
    expect(parsed.graph.edges).toHaveLength(1);
  });
});
