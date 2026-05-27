import { isAxioMapError } from '@axiomap/core';
import { main } from './index.js';

main().catch((error: unknown) => {
  const message =
    isAxioMapError(error) || error instanceof Error ? error.message : String(error);
  process.stderr.write(`axiomap-mcp: ${message}\n`);
  process.exitCode = 2;
});
