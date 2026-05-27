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

  // Detect from production source files only. Tests, config files (e.g.
  // root-level `next.config.js`) and generated files would otherwise shorten
  // the common prefix and collapse the real modules into one.
  const sources = files.filter((f) => f.kind === 'source');
  const considered = sources.length > 0 ? sources : files;

  // Group by top-level directory first. In a monorepo (e.g. `web-ui/` +
  // `service/`) the files share no common prefix, so we detect modules within
  // each root separately and prefix the names with the root.
  const roots = new Map<string, SourceFile[]>();
  for (const file of considered) {
    const top = file.relativePath.split('/')[0] ?? '';
    (roots.get(top) ?? roots.set(top, []).get(top)!).push(file);
  }

  const modules =
    roots.size <= 1
      ? detectWithin(considered, '')
      : [...roots.values()].flatMap((group) =>
          detectWithin(group, group[0]?.relativePath.split('/')[0] ?? ''),
        );

  return modules.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Groups a file set into modules by descending through single-container
 * directory chains (e.g. `src`, `src/main/java/com/app`) to the first level
 * that branches into multiple folders, then grouping by those folders. Files
 * above/at the branch level go to `(root)`. This survives loose files sitting
 * at intermediate levels (e.g. `next.config`-style or `Application.java`).
 */
function detectWithin(
  files: readonly SourceFile[],
  namePrefix: string,
): ModuleConfig[] {
  const dirSegmentsPerFile = files.map((f) => f.relativePath.split('/').slice(0, -1));

  let depth = 0;
  for (;;) {
    const deeper = dirSegmentsPerFile.filter((d) => d.length > depth);
    if (deeper.length === 0) break;
    const segments = new Set(deeper.map((d) => d[depth]!));
    if (segments.size > 1) break;
    depth += 1;
  }

  const container = (dirSegmentsPerFile.find((d) => d.length >= depth) ?? []).slice(0, depth);
  const named = (segment: string): string =>
    namePrefix ? `${namePrefix}/${segment}` : segment;

  const paths = new Map<string, string>();
  for (const segs of dirSegmentsPerFile) {
    if (segs.length > depth) {
      const segment = segs[depth]!;
      paths.set(named(segment), [...container, segment].join('/'));
    } else {
      paths.set(named(ROOT_MODULE_NAME), container.join('/') || '.');
    }
  }

  return [...paths.entries()].map(([name, path]) => ({
    name,
    path,
    tags: ['auto-detected'],
  }));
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
