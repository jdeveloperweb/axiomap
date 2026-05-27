import type { Ui } from './ui.js';

const BAR_WIDTH = 22;

export interface ProgressTask<T> {
  label: string;
  run: () => Promise<T>;
}

export type TaskOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; error: unknown };

type State = 'running' | 'done' | 'failed';

/**
 * Runs tasks concurrently, rendering one live progress bar per task in a TTY
 * (each bar animates while its task runs, then snaps to done/failed). In a
 * non-TTY (CI, pipes) it prints a simple line per completed task instead.
 */
export async function withProgress<T>(
  ui: Ui,
  tasks: ReadonlyArray<ProgressTask<T>>,
): Promise<Array<TaskOutcome<T>>> {
  const { colors } = ui;
  const states: State[] = tasks.map(() => 'running');
  const labelWidth = Math.max(...tasks.map((t) => t.label.length), 1);
  const interactive = Boolean(process.stdout.isTTY) && tasks.length > 0;

  let frame = 0;
  let printed = false;

  const bar = (state: State): string => {
    if (state === 'done') return colors.green('█'.repeat(BAR_WIDTH));
    if (state === 'failed') {
      return colors.red('█'.repeat(8)) + colors.dim('░'.repeat(BAR_WIDTH - 8));
    }
    const fill = frame % (BAR_WIDTH + 1);
    return colors.cyan('█'.repeat(fill)) + colors.dim('░'.repeat(BAR_WIDTH - fill));
  };

  const status = (state: State): string => {
    if (state === 'done') return colors.green('done');
    if (state === 'failed') return colors.yellow('kept deterministic');
    return colors.dim('generating…');
  };

  const render = (): void => {
    let out = '';
    if (printed) out += `\x1b[${tasks.length}A`; // move cursor up
    for (let i = 0; i < tasks.length; i += 1) {
      const label = tasks[i]!.label.padEnd(labelWidth);
      out += `\x1b[2K  ${label}  ${bar(states[i]!)}  ${status(states[i]!)}\n`;
    }
    process.stdout.write(out);
    printed = true;
  };

  if (interactive) render();
  const timer = interactive
    ? setInterval(() => {
        frame += 1;
        render();
      }, 90)
    : undefined;

  const results = await Promise.all(
    tasks.map(async (task, i): Promise<TaskOutcome<T>> => {
      try {
        const value = await task.run();
        states[i] = 'done';
        if (!interactive) ui.print(`${colors.green('✓')} ${task.label}`);
        return { ok: true, value };
      } catch (error) {
        states[i] = 'failed';
        if (!interactive) ui.print(`${colors.yellow('•')} ${task.label} (kept deterministic)`);
        return { ok: false, error };
      } finally {
        if (interactive) render();
      }
    }),
  );

  if (timer) clearInterval(timer);
  if (interactive) render();
  return results;
}
