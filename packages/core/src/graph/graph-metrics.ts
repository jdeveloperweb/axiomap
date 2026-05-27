import type { ModuleConfig } from '../config/schema.js';
import type { DependencyGraph, ModuleNode, SourceFile } from '../domain/types.js';

/**
 * Returns the name of the most specific configured module that contains the
 * given file, or undefined when the file belongs to no configured module.
 */
export function assignModule(
  relativePath: string,
  modules: readonly ModuleConfig[],
): string | undefined {
  let best: ModuleConfig | undefined;
  for (const mod of modules) {
    const inside =
      relativePath === mod.path || relativePath.startsWith(`${mod.path}/`);
    if (inside && (!best || mod.path.length > best.path.length)) {
      best = mod;
    }
  }
  return best?.name;
}

/** Maps each file to its module name (when one is configured). */
export function assignModules(
  files: readonly SourceFile[],
  modules: readonly ModuleConfig[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const file of files) {
    const name = assignModule(file.relativePath, modules);
    if (name) map.set(file.relativePath, name);
  }
  return map;
}

/**
 * Computes per-module metrics: member files, cross-module inbound/outbound
 * dependency counts and instability `I = out / (in + out)` (0 when isolated).
 *
 * Modules are returned sorted by name for deterministic output.
 */
export function buildModules(
  files: readonly SourceFile[],
  graph: DependencyGraph,
  modules: readonly ModuleConfig[],
): ModuleNode[] {
  const fileToModule = assignModules(files, modules);

  const result = new Map<string, ModuleNode>();
  for (const mod of modules) {
    result.set(mod.name, {
      id: mod.name,
      name: mod.name,
      path: mod.path,
      files: [],
      tags: mod.tags,
      inboundDependencies: 0,
      outboundDependencies: 0,
      instability: 0,
    });
  }

  for (const file of files) {
    const name = fileToModule.get(file.relativePath);
    if (name) result.get(name)?.files.push(file.relativePath);
  }

  for (const edge of graph.edges) {
    const fromModule = fileToModule.get(edge.from);
    const toModule = fileToModule.get(edge.to);
    if (!fromModule && !toModule) continue;
    if (fromModule && fromModule !== toModule) {
      const node = result.get(fromModule);
      if (node) node.outboundDependencies += 1;
    }
    if (toModule && toModule !== fromModule) {
      const node = result.get(toModule);
      if (node) node.inboundDependencies += 1;
    }
  }

  const modulesOut: ModuleNode[] = [];
  for (const node of result.values()) {
    node.files.sort();
    const denominator = node.inboundDependencies + node.outboundDependencies;
    node.instability =
      denominator === 0
        ? 0
        : round(node.outboundDependencies / denominator);
    modulesOut.push(node);
  }

  modulesOut.sort((a, b) => a.name.localeCompare(b.name));
  return modulesOut;
}

/** Rounds to 2 decimals for stable, readable instability values. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}
