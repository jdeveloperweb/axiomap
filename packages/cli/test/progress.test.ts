import { describe, expect, it } from 'vitest';
import pc from 'picocolors';
import { withProgress } from '../src/progress.js';
import type { Ui } from '../src/ui.js';

const silentUi: Ui = {
  colors: pc.createColors(false),
  print: () => {},
  error: () => {},
  debug: () => {},
};

describe('withProgress', () => {
  it('runs all tasks concurrently and reports per-task outcomes', async () => {
    const order: string[] = [];
    const results = await withProgress(silentUi, [
      {
        label: 'a',
        run: async () => {
          await new Promise((r) => setTimeout(r, 5));
          order.push('a');
          return 1;
        },
      },
      {
        label: 'b',
        run: async () => {
          order.push('b'); // resolves first (no delay)
          return 2;
        },
      },
      {
        label: 'c',
        run: async () => {
          throw new Error('boom');
        },
      },
    ]);

    expect(results).toHaveLength(3);
    expect(results[0]).toEqual({ ok: true, value: 1 });
    expect(results[1]).toEqual({ ok: true, value: 2 });
    expect(results[2]?.ok).toBe(false);
    // 'b' (no delay) completes before 'a' (delayed) -> proves concurrency.
    expect(order).toEqual(['b', 'a']);
  });

  it('handles an empty task list', async () => {
    expect(await withProgress(silentUi, [])).toEqual([]);
  });
});
