import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadRepoContext } from './analysis.js';
import { createMcpServer } from './server.js';

export { createMcpServer } from './server.js';
export { loadRepoContext } from './analysis.js';
export type { RepoContext } from './analysis.js';
export * from './tools.js';

/**
 * Analyzes the current repository once, then serves AxioMap tools over stdio
 * for an MCP client. Called by the `axiomap-mcp` binary.
 */
export async function main(): Promise<void> {
  const configPath = process.env.AXIOMAP_CONFIG;
  const context = loadRepoContext(process.cwd(), configPath);
  const server = createMcpServer(context);
  await server.connect(new StdioServerTransport());
}
