import path from 'node:path';

/**
 * Converts a path to POSIX style (forward slashes). AxioMap stores and
 * compares all paths in POSIX form so reports are identical across platforms.
 */
export function toPosix(p: string): string {
  return p.replace(/\\/g, '/');
}

/**
 * Normalizes a relative path to a clean POSIX string: forward slashes,
 * collapsed `.`/`..` segments, no leading `./`, no trailing slash.
 */
export function normalizeRelative(p: string): string {
  const normalized = toPosix(path.posix.normalize(toPosix(p)));
  const withoutLeadingDot = normalized.replace(/^\.\//, '');
  return withoutLeadingDot === '.'
    ? '.'
    : withoutLeadingDot.replace(/\/$/, '');
}

/**
 * Returns the POSIX relative path from `from` to `to`. Both inputs may be
 * absolute or relative and use either slash style.
 */
export function relativePosix(from: string, to: string): string {
  return toPosix(path.relative(from, to));
}
