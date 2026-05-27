import pc from 'picocolors';

export interface UiOptions {
  color: boolean;
  verbose: boolean;
}

/** Terminal output helpers with optional color and verbose diagnostics. */
export interface Ui {
  readonly colors: ReturnType<typeof pc.createColors>;
  /** Write a line to stdout. */
  print(line?: string): void;
  /** Write a line to stderr. */
  error(line: string): void;
  /** Write a line to stderr only when `--verbose` is set. */
  debug(line: string): void;
}

export function createUi(options: UiOptions): Ui {
  const colors = pc.createColors(options.color);
  return {
    colors,
    print: (line = '') => process.stdout.write(`${line}\n`),
    error: (line) => process.stderr.write(`${line}\n`),
    debug: (line) => {
      if (options.verbose) process.stderr.write(`${colors.dim(`[debug] ${line}`)}\n`);
    },
  };
}
