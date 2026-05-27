import {
  assignModules,
  calculatePrRisk,
  createMatcher,
  GraphIndex,
  renderAgentsMd,
  renderCopilotInstructions,
  RULE_IDS,
  type Finding,
  type ScanResult,
  type Severity,
} from '@axiomap/core';

/**
 * Pure builders for each MCP tool's output. They take a {@link ScanResult} and
 * return JSON-serializable objects, with no MCP-SDK dependency — so the tool
 * logic is fully unit-testable independently of the transport.
 */

export interface CodebaseMapOutput {
  summary: string;
  modules: Array<{
    name: string;
    path: string;
    files: number;
    instability: number;
  }>;
}

export function getCodebaseMap(result: ScanResult): CodebaseMapOutput {
  const { snapshot, config } = result;
  return {
    summary: `${config.project.name}: ${snapshot.metrics.filesAnalyzed} files, ${snapshot.metrics.modulesDetected} modules, health ${result.health.score}/100 (${result.health.grade}).`,
    modules: snapshot.modules.map((m) => ({
      name: m.name,
      path: m.path,
      files: m.files.length,
      instability: m.instability,
    })),
  };
}

export interface ModuleDependenciesOutput {
  module: string;
  dependsOn: string[];
  dependedOnBy: string[];
}

export function getModuleDependencies(
  result: ScanResult,
  moduleName: string,
): ModuleDependenciesOutput {
  const fileToModule = assignModules(result.snapshot.files, result.config.modules);
  const dependsOn = new Set<string>();
  const dependedOnBy = new Set<string>();

  for (const edge of result.snapshot.graph.edges) {
    const from = fileToModule.get(edge.from);
    const to = fileToModule.get(edge.to);
    if (from === moduleName && to && to !== moduleName) dependsOn.add(to);
    if (to === moduleName && from && from !== moduleName) dependedOnBy.add(from);
  }

  return {
    module: moduleName,
    dependsOn: [...dependsOn].sort(),
    dependedOnBy: [...dependedOnBy].sort(),
  };
}

export interface ViolationsOutput {
  findings: Finding[];
}

export function getArchitectureViolations(
  result: ScanResult,
  severity?: Severity,
): ViolationsOutput {
  let findings = result.snapshot.findings.filter(
    (f) => f.category === 'architecture' || f.category === 'dependency',
  );
  if (severity) findings = findings.filter((f) => f.severity === severity);
  return { findings };
}

export interface CriticalFilesOutput {
  criticalPaths: Array<{ file: string; tested: boolean }>;
  highImpact: Array<{ file: string; dependents: number }>;
}

export function getCriticalFiles(result: ScanResult): CriticalFilesOutput {
  const { snapshot, config } = result;
  const matchesCritical = createMatcher(config.criticalPaths.map((c) => c.path));
  const untested = new Set(
    snapshot.findings
      .filter((f) => f.ruleId === RULE_IDS.criticalPathTest)
      .map((f) => f.evidence[0]?.file),
  );

  const criticalPaths = snapshot.files
    .filter((f) => f.kind !== 'test' && matchesCritical(f.relativePath))
    .map((f) => ({ file: f.relativePath, tested: !untested.has(f.relativePath) }));

  const index = new GraphIndex(snapshot.graph);
  const highImpact = snapshot.graph.nodes
    .map((n) => ({ file: n.id, dependents: index.inboundDegree(n.id) }))
    .filter((e) => e.dependents > 0)
    .sort((a, b) => b.dependents - a.dependents || a.file.localeCompare(b.file))
    .slice(0, 10);

  return { criticalPaths, highImpact };
}

export interface AgentInstructionsOutput {
  instructions: string;
}

export function getAgentInstructions(
  result: ScanResult,
  target: 'claude' | 'cursor' | 'copilot' = 'claude',
): AgentInstructionsOutput {
  const instructions =
    target === 'copilot' ? renderCopilotInstructions(result) : renderAgentsMd(result);
  return { instructions };
}

export interface PrRiskOutput {
  risk: string;
  score: number;
  reasons: string[];
  changedFiles: string[];
}

export function getPrRiskScore(
  result: ScanResult,
  changedFiles: string[],
): PrRiskOutput {
  const risk = calculatePrRisk({
    config: result.config,
    snapshot: result.snapshot,
    changedFiles,
  });
  return {
    risk: risk.risk,
    score: risk.score,
    reasons: risk.reasons,
    changedFiles: risk.changedFiles,
  };
}
