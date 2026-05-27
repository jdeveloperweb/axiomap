import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getChangedFiles, VERSION } from '@axiomap/core';
import type { RepoContext } from './analysis.js';
import {
  getAgentInstructions,
  getArchitectureViolations,
  getCodebaseMap,
  getCriticalFiles,
  getModuleDependencies,
  getPrRiskScore,
} from './tools.js';

function jsonResult(value: unknown): {
  content: Array<{ type: 'text'; text: string }>;
} {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}

/**
 * Builds an MCP server that exposes AxioMap codebase intelligence as tools.
 * The server is a thin wrapper: every tool delegates to the pure builders in
 * `tools.ts`, which read the precomputed snapshot (no duplicated logic).
 */
export function createMcpServer(context: RepoContext): McpServer {
  const { result, loaded } = context;
  const server = new McpServer({ name: 'axiomap', version: VERSION });

  server.registerTool(
    'get_codebase_map',
    { description: 'Summary of the codebase and its modules.' },
    () => jsonResult(getCodebaseMap(result)),
  );

  server.registerTool(
    'get_module_dependencies',
    {
      description: 'Modules that the given module depends on and is depended on by.',
      inputSchema: { module: z.string().describe('Module name from the config.') },
    },
    ({ module }) => jsonResult(getModuleDependencies(result, module)),
  );

  server.registerTool(
    'get_architecture_violations',
    {
      description: 'Architecture and dependency findings, optionally filtered by severity.',
      inputSchema: {
        severity: z.enum(['info', 'warning', 'error']).optional(),
      },
    },
    ({ severity }) => jsonResult(getArchitectureViolations(result, severity)),
  );

  server.registerTool(
    'get_critical_files',
    { description: 'Critical-path files (with test status) and high-impact files.' },
    () => jsonResult(getCriticalFiles(result)),
  );

  server.registerTool(
    'get_pr_risk_score',
    {
      description: 'Architectural risk score for changes between two git refs.',
      inputSchema: {
        base: z.string().default('main'),
        head: z.string().default('HEAD'),
      },
    },
    ({ base, head }) => {
      const changedFiles = getChangedFiles({ rootPath: loaded.rootPath, base, head });
      return jsonResult(getPrRiskScore(result, changedFiles));
    },
  );

  server.registerTool(
    'get_agent_instructions',
    {
      description: 'Agent instructions (AGENTS.md or Copilot instructions).',
      inputSchema: {
        target: z.enum(['claude', 'cursor', 'copilot']).default('claude'),
      },
    },
    ({ target }) => jsonResult(getAgentInstructions(result, target)),
  );

  return server;
}
