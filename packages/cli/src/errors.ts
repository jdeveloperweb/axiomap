import { isAxioMapError } from '@axiomap/core';
import type { Ui } from './ui.js';

/** CLI exit codes (TDD §6.5). */
export const EXIT = {
  ok: 0,
  findings: 1,
  operational: 2,
} as const;

/**
 * Renders an error as a friendly message and returns the appropriate exit
 * code. Stack traces are only shown with `--verbose` so the default output
 * stays clean (master prompt rule §8).
 */
export function reportError(error: unknown, ui: Ui, verbose: boolean): number {
  const { colors } = ui;

  if (isAxioMapError(error)) {
    ui.error(`${colors.red('error')} ${error.message}`);
    ui.error(colors.dim(`code: ${error.code}`));
  } else if (error instanceof Error) {
    ui.error(`${colors.red('error')} ${error.message}`);
  } else {
    ui.error(`${colors.red('error')} ${String(error)}`);
  }

  if (verbose && error instanceof Error && error.stack) {
    ui.error(colors.dim(error.stack));
  }

  return EXIT.operational;
}
