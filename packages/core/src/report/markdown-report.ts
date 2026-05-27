import type { ScanResult } from '../domain/result.js';
import type { Finding } from '../domain/types.js';
import { RULE_IDS } from '../policy/types.js';

/**
 * Renders the human-readable Markdown report (TDD §23.1). Output is
 * deterministic given a fixed `generatedAt`, so it is safe to snapshot-test.
 */
export function renderMarkdownReport(result: ScanResult): string {
  const { config, snapshot, health } = result;
  const m = snapshot.metrics;
  const lines: string[] = [];
  const add = (...l: string[]): void => {
    lines.push(...l);
  };

  add(`# AxioMap Report`, '');

  add(`## Summary`, '');
  add(`- **Project:** ${config.project.name}`);
  add(`- **Languages:** ${languageList(snapshot)}`);
  add(`- **Files analyzed:** ${m.filesAnalyzed}`);
  add(`- **Modules detected:** ${m.modulesDetected}`);
  add(`- **Edges detected:** ${m.edgesDetected}`);
  add(`- **Circular dependencies:** ${m.circularDependencies}`);
  add(`- **Boundary violations:** ${m.boundaryViolations}`);
  add(`- **Critical files without tests:** ${m.criticalFilesWithoutTests}`);
  add(`- **Architecture health:** ${health.score}/100 (${health.grade})`);
  add(`- **Generated at:** ${snapshot.generatedAt}`, '');

  add(`## Architecture Health`, '');
  add(`Score: **${health.score}/100** — Grade **${health.grade}**`, '');
  if (health.factors.length === 0) {
    add('No penalties applied. ✅', '');
  } else {
    add('| Factor | Impact | Explanation |', '| --- | --- | --- |');
    for (const f of health.factors) {
      add(`| ${f.name} | ${f.impact} | ${f.explanation} |`);
    }
    add('');
  }

  add(`## Key Findings`, '');
  const blocking = snapshot.findings.filter((f) => f.severity !== 'info');
  if (blocking.length === 0) {
    add('No errors or warnings found. ✅', '');
  } else {
    for (const f of blocking) {
      add(`- **[${f.severity}]** ${f.title}: ${f.description}`);
    }
    add('');
  }

  add(`## Dependency Graph Summary`, '');
  add(`- **Nodes:** ${snapshot.graph.nodes.length}`);
  add(`- **Edges:** ${snapshot.graph.edges.length}`);
  add(`- **External packages:** ${snapshot.externalDependencies.length}`, '');

  add(`## Modules`, '');
  if (snapshot.modules.length === 0) {
    add('No modules configured.', '');
  } else {
    add(
      '| Module | Files | Inbound | Outbound | Instability |',
      '| --- | --- | --- | --- | --- |',
    );
    for (const mod of snapshot.modules) {
      add(
        `| ${mod.name} | ${mod.files.length} | ${mod.inboundDependencies} | ${mod.outboundDependencies} | ${mod.instability} |`,
      );
    }
    add('');
  }

  add(`## Boundary Violations`, '');
  renderFindingList(
    add,
    snapshot.findings.filter((f) => f.ruleId === RULE_IDS.boundary),
    'No boundary violations. ✅',
  );

  add(`## Cycles`, '');
  if (snapshot.cycles.length === 0) {
    add('No circular dependencies. ✅', '');
  } else {
    for (const cycle of snapshot.cycles) {
      add(`- ${cycle.files.join(' → ')}`);
    }
    add('');
  }

  add(`## Critical Files`, '');
  renderFindingList(
    add,
    snapshot.findings.filter((f) => f.ruleId === RULE_IDS.criticalPathTest),
    'No critical-path test gaps. ✅',
  );

  add(`## Recommendations`, '');
  const recommendations = uniqueRecommendations(snapshot.findings);
  if (recommendations.length === 0) {
    add('No recommendations.', '');
  } else {
    for (const rec of recommendations) add(`- ${rec}`);
    add('');
  }

  add(`## Generated Context`, '');
  add(
    'Run `axiomap agent-context` to generate `AGENTS.md` and `CODEBASE_MAP.md` from this analysis.',
    '',
  );

  return `${lines.join('\n').trimEnd()}\n`;
}

function renderFindingList(
  add: (...l: string[]) => void,
  findings: Finding[],
  emptyMessage: string,
): void {
  if (findings.length === 0) {
    add(emptyMessage, '');
    return;
  }
  for (const f of findings) {
    const where = f.evidence[0]?.file ? ` (\`${f.evidence[0].file}\`)` : '';
    add(`- **[${f.severity}]** ${f.description}${where}`);
  }
  add('');
}

function languageList(snapshot: ScanResult['snapshot']): string {
  if (snapshot.languageProfiles.length === 0) return 'unknown';
  return snapshot.languageProfiles
    .map((p) => `${p.language} (${p.fileCount})`)
    .join(', ');
}

function uniqueRecommendations(findings: readonly Finding[]): string[] {
  const seen = new Set<string>();
  for (const f of findings) {
    if (f.recommendation) seen.add(f.recommendation);
  }
  return [...seen].sort();
}
