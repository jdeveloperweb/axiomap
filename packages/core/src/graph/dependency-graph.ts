import type {
  DependencyGraph,
  GraphEdge,
  GraphNode,
  SourceFile,
} from '../domain/types.js';

/**
 * Builds a dependency graph from analyzed source files.
 *
 * - one node per internal file;
 * - one edge per resolved internal import (external/unresolved imports are
 *   skipped — they are tracked elsewhere as external/unresolved);
 * - duplicate edges between the same pair are merged, accumulating `weight`.
 *
 * Output is deterministic: nodes and edges are sorted by path.
 */
export function buildGraph(files: SourceFile[]): DependencyGraph {
  const nodeIds = new Set(files.map((f) => f.relativePath));

  const nodes: GraphNode[] = files.map((file) => ({
    id: file.relativePath,
    path: file.relativePath,
    kind: file.kind,
  }));

  const edgeMap = new Map<string, GraphEdge>();
  for (const file of files) {
    for (const edge of file.imports) {
      if (edge.isExternal || !edge.resolvedPath) continue;
      if (!nodeIds.has(edge.resolvedPath)) continue;
      const key = `${edge.from} ${edge.resolvedPath}`;
      const existing = edgeMap.get(key);
      if (existing) {
        existing.weight = (existing.weight ?? 1) + 1;
      } else {
        edgeMap.set(key, {
          from: edge.from,
          to: edge.resolvedPath,
          kind: edge.kind,
          weight: 1,
        });
      }
    }
  }

  const edges = [...edgeMap.values()].sort(
    (a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to),
  );
  nodes.sort((a, b) => a.id.localeCompare(b.id));

  return { nodes, edges };
}

/** Adjacency views over a {@link DependencyGraph} for efficient queries. */
export class GraphIndex {
  private readonly outgoing = new Map<string, Set<string>>();
  private readonly incoming = new Map<string, Set<string>>();

  constructor(graph: DependencyGraph) {
    for (const node of graph.nodes) {
      this.outgoing.set(node.id, new Set());
      this.incoming.set(node.id, new Set());
    }
    for (const edge of graph.edges) {
      this.outgoing.get(edge.from)?.add(edge.to);
      this.incoming.get(edge.to)?.add(edge.from);
    }
  }

  /** Direct dependencies (files this file imports). */
  dependencies(id: string): string[] {
    return [...(this.outgoing.get(id) ?? [])].sort();
  }

  /** Direct dependents (files that import this file). */
  dependents(id: string): string[] {
    return [...(this.incoming.get(id) ?? [])].sort();
  }

  outboundDegree(id: string): number {
    return this.outgoing.get(id)?.size ?? 0;
  }

  inboundDegree(id: string): number {
    return this.incoming.get(id)?.size ?? 0;
  }
}
