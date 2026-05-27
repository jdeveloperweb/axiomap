import { describe, expect, it } from 'vitest';
import {
  createCompositeAnalyzer,
  type AnalyzeResult,
  type LanguageAnalyzer,
  type SourceFile,
} from '../src/index.js';

function file(relativePath: string, extension: string): SourceFile {
  return {
    id: relativePath,
    absolutePath: `/repo/${relativePath}`,
    relativePath,
    extension,
    language: 'typescript',
    kind: 'source',
    sizeBytes: 1,
    imports: [],
    tags: [],
  };
}

// Fake analyzer that tags each file with one synthetic import and one external dep.
function fakeAnalyzer(id: string, extensions: string[], pkg: string): LanguageAnalyzer {
  return {
    id,
    extensions,
    analyze: (files): AnalyzeResult => ({
      files: files.map((f) => ({
        ...f,
        imports: [
          {
            from: f.relativePath,
            to: pkg,
            rawSpecifier: pkg,
            kind: 'static',
            isExternal: true,
            packageName: pkg,
          },
        ],
      })),
      externalDependencies: [{ packageName: pkg, importedByCount: files.length }],
    }),
  };
}

describe('createCompositeAnalyzer', () => {
  it('routes files to the analyzer owning their extension', () => {
    const composite = createCompositeAnalyzer([
      fakeAnalyzer('ts', ['.ts'], 'react'),
      fakeAnalyzer('py', ['.py'], 'requests'),
    ]);

    const { files, externalDependencies } = composite(
      [file('a.ts', '.ts'), file('b.py', '.py'), file('c.ts', '.ts')],
      {},
    );

    expect(files.find((f) => f.relativePath === 'a.ts')?.imports[0]?.packageName).toBe('react');
    expect(files.find((f) => f.relativePath === 'b.py')?.imports[0]?.packageName).toBe('requests');
    // deterministic sort by path
    expect(files.map((f) => f.relativePath)).toEqual(['a.ts', 'b.py', 'c.ts']);
    // merged + sorted external deps
    expect(externalDependencies).toEqual([
      { packageName: 'react', importedByCount: 2 },
      { packageName: 'requests', importedByCount: 1 },
    ]);
  });

  it('passes through files no analyzer claims, with no imports', () => {
    const composite = createCompositeAnalyzer([fakeAnalyzer('ts', ['.ts'], 'react')]);
    const { files } = composite([file('data.json', '.json')], {});
    expect(files[0]?.imports).toEqual([]);
  });
});
