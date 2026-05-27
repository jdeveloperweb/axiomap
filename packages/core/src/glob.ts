import picomatch from 'picomatch';

/**
 * Compiles one or more globs into a matcher over POSIX paths. A bare directory
 * prefix like `src/domain` is treated as `src/domain/**` so configuration can
 * use either form.
 */
export function createMatcher(
  patterns: string | readonly string[],
): (path: string) => boolean {
  const list = (Array.isArray(patterns) ? patterns : [patterns]) as string[];
  if (list.length === 0) return () => false;
  const expanded = list.flatMap((p) =>
    p.includes('*') ? [p] : [p, `${p.replace(/\/$/, '')}/**`],
  );
  return picomatch(expanded);
}
