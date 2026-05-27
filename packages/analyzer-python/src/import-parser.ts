/** A raw Python import statement, before resolution. */
export interface PyRawImport {
  kind: 'import' | 'from';
  /** Dotted module path without leading dots (may be '' for `from . import x`). */
  module: string;
  /** Number of leading dots: 0 = absolute, 1 = current package, 2 = parent, … */
  level: number;
  /** Imported names for `from ... import a, b` (base names, aliases stripped). */
  names: string[];
}

/**
 * Extracts Python import statements from source. Recognizes:
 *
 *   import a / import a.b as c / import a, b
 *   from a.b import c, d as e / from a.b import (c, d) / from a.b import *
 *   from . import x / from ..pkg.sub import y
 *
 * Works on logical statements (joining parenthesized and backslash-continued
 * lines). It does not execute code; dynamic `importlib` calls are out of scope.
 */
export function parsePythonImports(source: string): PyRawImport[] {
  const lines = source.split(/\r?\n/);
  const result: PyRawImport[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const current = lines[i] ?? '';
    if (!/^\s*(import|from)\s/.test(current)) continue;

    let statement = current;
    // Join continuation lines: unbalanced "(" or trailing backslash.
    while (
      countChar(statement, '(') > countChar(statement, ')') ||
      /\\\s*$/.test(statement)
    ) {
      i += 1;
      if (i >= lines.length) break;
      statement = `${statement.replace(/\\\s*$/, ' ')} ${lines[i] ?? ''}`;
    }

    result.push(...parseStatement(statement));
  }

  return result;
}

function parseStatement(raw: string): PyRawImport[] {
  // Drop a trailing comment (rare inside import statements).
  const statement = stripComment(raw).trim();

  const fromMatch = /^from\s+(\.*)([\w.]*)\s+import\s+(.+)$/.exec(statement);
  if (fromMatch) {
    const level = fromMatch[1]?.length ?? 0;
    const module = fromMatch[2] ?? '';
    const names = parseNames(fromMatch[3] ?? '');
    return [{ kind: 'from', module, level, names }];
  }

  const importMatch = /^import\s+(.+)$/.exec(statement);
  if (importMatch) {
    return splitTopLevel(importMatch[1] ?? '')
      .map((part) => part.split(/\s+as\s+/)[0]?.trim() ?? '')
      .filter((module) => module.length > 0)
      .map((module) => ({ kind: 'import', module, level: 0, names: [] }));
  }

  return [];
}

function parseNames(rest: string): string[] {
  const cleaned = rest.replace(/[()]/g, '').trim();
  if (cleaned === '*') return ['*'];
  return splitTopLevel(cleaned)
    .map((part) => part.split(/\s+as\s+/)[0]?.trim() ?? '')
    .filter((name) => name.length > 0 && name !== '*');
}

function splitTopLevel(text: string): string[] {
  return text.split(',').map((p) => p.trim());
}

function stripComment(line: string): string {
  const hash = line.indexOf('#');
  return hash === -1 ? line : line.slice(0, hash);
}

function countChar(text: string, char: string): number {
  let count = 0;
  for (const c of text) if (c === char) count += 1;
  return count;
}
