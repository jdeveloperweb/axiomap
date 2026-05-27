import type { Finding } from '../domain/types.js';
import { RULE_IDS, type PolicyContext, type PolicyRule } from './types.js';

/**
 * Reports missing agent-context files when their generation is enabled in
 * config but the file is absent (TDD §20.2). Requires the caller to supply
 * `agentContext` presence facts; otherwise the rule is a no-op.
 */
export const missingAgentContextRule: PolicyRule = {
  id: RULE_IDS.missingAgentContext,
  run({ config, agentContext }: PolicyContext): Finding[] {
    if (!agentContext) return [];

    const findings: Finding[] = [];
    const { generate } = config.agent;

    if (generate.agentsMd && !agentContext.agentsMdExists) {
      findings.push(makeFinding('AGENTS.md', 'agents-md'));
    }
    if (generate.copilotInstructions && !agentContext.copilotInstructionsExists) {
      findings.push(makeFinding('.github/copilot-instructions.md', 'copilot'));
    }

    return findings;
  },
};

function makeFinding(file: string, suffix: string): Finding {
  return {
    id: `${RULE_IDS.missingAgentContext}:${suffix}`,
    ruleId: RULE_IDS.missingAgentContext,
    title: 'Missing agent context file',
    description: `${file} is enabled in configuration but does not exist.`,
    severity: 'warning',
    category: 'documentation',
    evidence: [{ file, message: 'Expected file is missing.' }],
    recommendation: `Run \`axiomap agent-context\` to generate ${file}.`,
  };
}
