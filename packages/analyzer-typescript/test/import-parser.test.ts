import { describe, expect, it } from 'vitest';
import { parseModule } from '../src/import-parser.js';

describe('parseModule', () => {
  it('extracts default, named, type-only, re-export, export-star and dynamic imports', () => {
    const source = [
      "import x from './x';",
      "import { y } from '../y';",
      "import type { Z } from './z';",
      "export { a } from './a';",
      "export * from './b';",
      "const mod = await import('./dynamic');",
      "import express from 'express';",
    ].join('\n');

    const { imports } = parseModule('src/index.ts', source);
    const byKind = (kind: string) =>
      imports.filter((i) => i.kind === kind).map((i) => i.rawSpecifier);

    expect(byKind('static')).toEqual(
      expect.arrayContaining(['./x', '../y', './a', './b', 'express']),
    );
    expect(byKind('type-only')).toEqual(['./z']);
    expect(byKind('dynamic')).toEqual(['./dynamic']);
  });

  it('records re-exports and export-star as exports', () => {
    const { exports } = parseModule(
      'src/index.ts',
      "export { a, b } from './a';\nexport * from './b';\nexport const local = 1;",
    );
    const names = exports.map((e) => e.name);
    expect(names).toContain('a');
    expect(names).toContain('b');
    expect(names).toContain('*');
    expect(names).toContain('local');
  });

  it('parses TSX without choking on JSX syntax', () => {
    const { imports } = parseModule(
      'src/App.tsx',
      "import React from 'react';\nexport const App = () => <div>hi</div>;",
    );
    expect(imports.map((i) => i.rawSpecifier)).toContain('react');
  });

  it('returns empty results for a module without imports', () => {
    const { imports, exports } = parseModule('src/empty.ts', 'const x = 1;');
    expect(imports).toEqual([]);
    expect(exports).toEqual([]);
  });
});
