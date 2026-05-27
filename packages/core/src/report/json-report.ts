import type { ScanResult } from '../domain/result.js';

/** Stable, machine-readable report object (TDD §23.2). No absolute paths. */
export interface JsonReport {
  version: string;
  repository: {
    name: string;
    root: string;
    packageManager: string;
    languages: string[];
    generatedAt: string;
  };
  metrics: ScanResult['snapshot']['metrics'];
  scores: { health: ScanResult['health'] };
  findings: ScanResult['snapshot']['findings'];
  modules: ScanResult['snapshot']['modules'];
  externalDependencies: ScanResult['snapshot']['externalDependencies'];
  graph: ScanResult['snapshot']['graph'];
}

/** Builds the JSON report object from a scan result. */
export function buildJsonReport(result: ScanResult): JsonReport {
  const { config, snapshot, health } = result;
  return {
    version: '1.0',
    repository: {
      name: config.project.name,
      root: config.project.root,
      packageManager: snapshot.packageManager,
      languages: snapshot.languageProfiles.map((p) => p.language),
      generatedAt: snapshot.generatedAt,
    },
    metrics: snapshot.metrics,
    scores: { health },
    findings: snapshot.findings,
    modules: snapshot.modules,
    externalDependencies: snapshot.externalDependencies,
    graph: snapshot.graph,
  };
}

/** Renders the JSON report as a pretty-printed, deterministic string. */
export function renderJsonReport(result: ScanResult): string {
  return `${JSON.stringify(buildJsonReport(result), null, 2)}\n`;
}
