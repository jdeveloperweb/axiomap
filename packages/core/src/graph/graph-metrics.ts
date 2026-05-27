import type { ModuleConfig } from '../config/schema.js';
import type { DependencyGraph, ModuleNode, SourceFile } from '../domain/types.js';

/** Label used for files that sit directly in the common source root. */
export const ROOT_MODULE_NAME = '(root)';

/** Infers a human-readable architectural role from a module/folder name. */
export function moduleRole(name: string): string {
  const n = name.toLowerCase();
  if (/(controller|^api$|web|rest|http|route|handler|endpoint)/.test(n)) {
    return 'HTTP / API adapter';
  }
  if (/(service|usecase|use-case|application|^app$|business|logic|manager)/.test(n)) {
    return 'Business logic';
  }
  if (/(repository|repositories|dao|persistence|store|^data$|mapper)/.test(n)) {
    return 'Data access';
  }
  if (/(model|models|entity|entities|domain|^dto$|schema|^types?$)/.test(n)) {
    return 'Domain / data model';
  }
  if (/(config|configuration|setup|bootstrap)/.test(n)) {
    return 'Configuration';
  }
  if (/(util|utils|common|shared|helper|lib|^core$|infra|infrastructure)/.test(n)) {
    return 'Utilities / infrastructure';
  }
  if (/(component|components|view|views|page|pages|^ui$|screen)/.test(n)) {
    return 'UI / presentation';
  }
  return 'Module';
}

/**
 * Derives modules from the actual directory structure when none are configured
 * (or the configured ones match nothing). Files are grouped by the first path
 * segment below their longest common directory prefix — e.g. a Spring app
 * yields `api`, `service`, `repository`, `model`, … and a `src/` app yields its
 * top-level folders. Detected modules are tagged `auto-detected`.
 */
export function detectModules(files: readonly SourceFile[]): ModuleConfig[] {
  if (files.length === 0) return [];

  // Detect from production sources only; mixing in test trees (e.g.
  // `src/test/java`) would shorten the common prefix and yield `main`/`test`
  // instead of the real packages.
  const sources = files.filter((f) => f.kind !== 'test');
  const considered = sources.length > 0 ? sources : files;
  const dirSegmentsPerFile = considered.map((f) =>
    f.relativePath.split('/').slice(0, -1),
  );

  let prefix = dirSegmentsPerFile[0] ?? [];
  for (const segs of dirSegmentsPerFile) {
    let i = 0;
    while (i < prefix.length && i < segs.length && prefix[i] === segs[i]) i += 1;
    prefix = prefix.slice(0, i);
  }
  const prefixLength = prefix.length;
  const prefixPath = prefix.join('/');

  const paths = new Map<string, string>();
  for (const segs of dirSegmentsPerFile) {
    if (segs.length > prefixLength) {
      const name = segs[prefixLength]!;
      paths.set(name, [...prefix, name].join('/'));
    } else {
      paths.set(ROOT_MODULE_NAME, prefixPath || '.');
    }
  }

  return [...paths.entries()]
    .map(([name, path]) => ({ name, path, tags: ['auto-detected'] }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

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
