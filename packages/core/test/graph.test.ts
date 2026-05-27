import { describe, expect, it } from 'vitest';
import {
  buildGraph,
  buildModules,
  detectCycles,
  GraphIndex,
  type ImportEdge,
  type SourceFile,
} from '../src/index.js';

function edge(from: string, to: string): ImportEdge {
  return {
    from,
    to,
    rawSpecifier: `./${to}`,
    resolvedPath: to,
    kind: 'static',
    isExternal: false,
  };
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

describe('buildGraph', () => {
  it('creates nodes per file and edges per resolved internal import', () => {
    const files = [
      file('src/a.ts', [edge('src/a.ts', 'src/b.ts')]),
      file('src/b.ts'),
    ];
    const graph = buildGraph(files);
    expect(graph.nodes.map((n) => n.id)).toEqual(['src/a.ts', 'src/b.ts']);
    expect(graph.edges).toEqual([
      { from: 'src/a.ts', to: 'src/b.ts', kind: 'static', weight: 1 },
    ]);
  });

  it('ignores external and unresolved imports, and merges duplicates', () => {
    const external: ImportEdge = {
      from: 'src/a.ts',
      to: 'react',
      rawSpecifier: 'react',
      kind: 'static',
      isExternal: true,
      packageName: 'react',
    };
    const dup = [edge('src/a.ts', 'src/b.ts'), edge('src/a.ts', 'src/b.ts')];
    const files = [file('src/a.ts', [...dup, external]), file('src/b.ts')];
    const graph = buildGraph(files);
    expect(graph.edges).toHaveLength(1);
    expect(graph.edges[0]?.weight).toBe(2);
  });
});

describe('GraphIndex', () => {
  it('reports dependencies, dependents and degrees', () => {
    const files = [
      file('a.ts', [edge('a.ts', 'b.ts'), edge('a.ts', 'c.ts')]),
      file('b.ts', [edge('b.ts', 'c.ts')]),
      file('c.ts'),
    ];
    const index = new GraphIndex(buildGraph(files));
    expect(index.dependencies('a.ts')).toEqual(['b.ts', 'c.ts']);
    expect(index.dependents('c.ts')).toEqual(['a.ts', 'b.ts']);
    expect(index.outboundDegree('a.ts')).toBe(2);
    expect(index.inboundDegree('c.ts')).toBe(2);
  });
});

describe('detectCycles', () => {
  it('finds a simple cycle a -> b -> c -> a', () => {
    const files = [
      file('a.ts', [edge('a.ts', 'b.ts')]),
      file('b.ts', [edge('b.ts', 'c.ts')]),
      file('c.ts', [edge('c.ts', 'a.ts')]),
    ];
    const cycles = detectCycles(buildGraph(files));
    expect(cycles).toHaveLength(1);
    expect(cycles[0]?.files).toEqual(['a.ts', 'b.ts', 'c.ts']);
    expect(cycles[0]?.edges).toContain('a.ts -> b.ts');
  });

  it('does not report cycles for an acyclic graph', () => {
    const files = [
      file('a.ts', [edge('a.ts', 'b.ts')]),
      file('b.ts', [edge('b.ts', 'c.ts')]),
      file('c.ts'),
    ];
    expect(detectCycles(buildGraph(files))).toEqual([]);
  });

  it('detects multiple independent cycles', () => {
    const files = [
      file('a.ts', [edge('a.ts', 'b.ts')]),
      file('b.ts', [edge('b.ts', 'a.ts')]),
      file('x.ts', [edge('x.ts', 'y.ts')]),
      file('y.ts', [edge('y.ts', 'x.ts')]),
    ];
    const cycles = detectCycles(buildGraph(files));
    expect(cycles).toHaveLength(2);
  });
});

describe('buildModules', () => {
  it('groups files by module and computes instability', () => {
    const files = [
      file('src/domain/order.ts'),
      file('src/http/server.ts', [edge('src/http/server.ts', 'src/domain/order.ts')]),
    ];
    const graph = buildGraph(files);
    const modules = buildModules(files, graph, [
      { name: 'domain', path: 'src/domain', tags: ['core'] },
      { name: 'http', path: 'src/http', tags: ['adapter'] },
    ]);

    const domain = modules.find((m) => m.name === 'domain')!;
    const http = modules.find((m) => m.name === 'http')!;

    // http depends on domain: domain is stable (I=0), http is unstable (I=1).
    expect(domain.inboundDependencies).toBe(1);
    expect(domain.instability).toBe(0);
    expect(http.outboundDependencies).toBe(1);
    expect(http.instability).toBe(1);
    expect(domain.files).toEqual(['src/domain/order.ts']);
  });
});
