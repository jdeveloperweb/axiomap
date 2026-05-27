import type { ArchitectureHealthScore, PrRiskScore } from '../domain/types.js';

/** Renders a PR architecture review as Markdown (suitable for a PR comment). */
export function renderPrReport(
  risk: PrRiskScore,
  health: ArchitectureHealthScore,
): string {
  const lines: string[] = [];
  const add = (...l: string[]): void => {
    lines.push(...l);
  };

  add('## AxioMap Architecture Review', '');
  add(`Risk: **${risk.risk.toUpperCase()}** (${risk.score}/100)`);
  add(`Architecture health: ${health.score}/100 (${health.grade})`, '');

  add('### Reasons', '');
  if (risk.reasons.length === 0) {
    add('No elevated risk factors detected. ✅', '');
  } else {
    for (const reason of risk.reasons) add(`- ${reason}`);
    add('');
  }

  if (risk.findings.length > 0) {
    add('### Findings in changed files', '');
    for (const f of risk.findings) {
      const where = f.evidence[0]?.file ? ` (\`${f.evidence[0].file}\`)` : '';
      add(`- **[${f.severity}]** ${f.description}${where}`);
    }
    add('');
  }

  add(`Changed files analyzed: ${risk.changedFiles.length}`);

  return `${lines.join('\n').trimEnd()}\n`;
}
