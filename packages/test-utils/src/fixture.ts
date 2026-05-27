import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

/** Absolute path to the shared `test-fixtures/` directory at the repo root. */
export const FIXTURES_ROOT = resolve(here, '../../../test-fixtures');

/** Resolves an absolute path inside the shared `test-fixtures/` directory. */
export function fixturePath(...segments: string[]): string {
  return join(FIXTURES_ROOT, ...segments);
}
