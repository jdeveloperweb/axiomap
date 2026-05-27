import type { Command } from 'commander';
import { createUi, type Ui } from './ui.js';

export interface GlobalFlags {
  color: boolean;
  verbose: boolean;
}

/** Reads the global `--no-color`/`--verbose` flags merged from the program. */
export function resolveGlobals(command: Command): GlobalFlags {
  const opts = command.optsWithGlobals();
  return {
    color: opts.color !== false,
    verbose: opts.verbose === true,
  };
}

/** Builds a {@link Ui} from a command's resolved global flags. */
export function uiFor(command: Command): Ui {
  return createUi(resolveGlobals(command));
}
