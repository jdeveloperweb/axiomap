import { describe, expect, it } from 'vitest';
import { parsePythonImports } from '../src/import-parser.js';

describe('parsePythonImports', () => {
  it('parses plain and aliased imports', () => {
    expect(parsePythonImports('import a')).toEqual([
      { kind: 'import', module: 'a', level: 0, names: [] },
    ]);
    expect(parsePythonImports('import a.b.c as x')[0]).toMatchObject({ module: 'a.b.c' });
  });

  it('parses multiple modules on one import line', () => {
    const imports = parsePythonImports('import a, b.c');
    expect(imports.map((i) => i.module)).toEqual(['a', 'b.c']);
  });

  it('parses absolute from-imports with names and aliases', () => {
    const [imp] = parsePythonImports('from a.b import c, d as e');
    expect(imp).toMatchObject({ kind: 'from', module: 'a.b', level: 0, names: ['c', 'd'] });
  });

  it('parses relative imports with dot levels', () => {
    expect(parsePythonImports('from . import x')[0]).toMatchObject({
      module: '',
      level: 1,
      names: ['x'],
    });
    expect(parsePythonImports('from ..pkg.sub import y')[0]).toMatchObject({
      module: 'pkg.sub',
      level: 2,
      names: ['y'],
    });
  });

  it('parses parenthesized multi-line import lists', () => {
    const source = 'from pkg import (\n    a,\n    b,\n    c,\n)';
    expect(parsePythonImports(source)[0]?.names).toEqual(['a', 'b', 'c']);
  });

  it('handles wildcard imports', () => {
    expect(parsePythonImports('from pkg import *')[0]?.names).toEqual(['*']);
  });

  it('ignores comments and non-import lines', () => {
    const source = '# import not_real\nx = 1\nimport real';
    expect(parsePythonImports(source).map((i) => i.module)).toEqual(['real']);
  });
});
