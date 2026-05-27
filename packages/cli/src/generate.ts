import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import {
  AxioMapError,
  renderAgentsMd,
  renderArchitectureMd,
  renderCodebaseMap,
  renderCopilotInstructions,
  toPosix,
  type LoadedConfig,
  type ScanResult,
} from '@axiomap/core';
import type { Ui } from './ui.js';

/** Which generated documents to write. */
export interface GenerateSelection {
  agentsMd?: boolean;
  copilotInstructions?: boolean;
  codebaseMap?: boolean;
  architectureMd?: boolean;
}

/**
 * Writes the selected generated documents to the repository root and returns
 * the repo-relative POSIX paths written.
 */
export function writeGeneratedFiles(
  loaded: LoadedConfig,
  result: ScanResult,
  selection: GenerateSelection,
  ui: Ui,
): string[] {
  const { rootPath } = loaded;
  const written: string[] = [];

  const write = (relativeTarget: string, contents: string): void => {
    const absolute = resolve(rootPath, relativeTarget);
    try {
      mkdirSync(dirname(absolute), { recursive: true });
      writeFileSync(absolute, contents, 'utf8');
    } catch (error) {
      throw new AxioMapError(
        `Failed to write ${toPosix(absolute)}.`,
        'REPORT_WRITE_FAILED',
        { cause: error },
      );
    }
    written.push(toPosix(relative(rootPath, absolute)));
    ui.debug(`wrote ${toPosix(absolute)}`);
  };

  if (selection.agentsMd) write('AGENTS.md', renderAgentsMd(result));
  if (selection.copilotInstructions) {
    write(join('.github', 'copilot-instructions.md'), renderCopilotInstructions(result));
  }
  if (selection.codebaseMap) write('CODEBASE_MAP.md', renderCodebaseMap(result));
  if (selection.architectureMd) write('ARCHITECTURE.md', renderArchitectureMd(result));

  return written;
}
