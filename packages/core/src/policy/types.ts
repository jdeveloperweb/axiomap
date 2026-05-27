import type { AxioMapConfig } from '../config/schema.js';
import type { GraphIndex } from '../graph/dependency-graph.js';
import type {
  DependencyCycle,
  DependencyGraph,
  Finding,
  ModuleNode,
  SourceFile,
} from '../domain/types.js';

/** Optional facts about generated agent-context files, supplied by the caller. */
export interface AgentContextPresence {
  agentsMdExists: boolean;
  copilotInstructionsExists: boolean;
}

/**
 * Everything a policy rule needs to evaluate a repository. Cycles and the
 * graph index are precomputed once and shared so rules stay cheap and pure.
 */
export interface PolicyContext {
  config: AxioMapConfig;
  files: SourceFile[];
  graph: DependencyGraph;
  graphIndex: GraphIndex;
  cycles: DependencyCycle[];
  modules: ModuleNode[];
  agentContext?: AgentContextPresence;
}

/** A deterministic rule that turns repository facts into findings. */
export interface PolicyRule {
  readonly id: string;
  run(context: PolicyContext): Finding[];
}

/** Canonical rule identifiers used in findings and scoring. */
export const RULE_IDS = {
  boundary: 'architecture-boundary',
  cycle: 'dependency-cycle',
  criticalPathTest: 'critical-path-test',
  highCoupling: 'high-coupling',
  missingAgentContext: 'missing-agent-context',
} as const;
