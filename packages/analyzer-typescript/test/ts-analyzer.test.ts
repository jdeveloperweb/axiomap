import { describe, expect, it } from 'vitest';
import type { SourceFile } from '@axiomap/core';
import { analyzeFiles } from '../src/ts-analyzer.js';

function file(relativePath: string): SourceFile {
  return {
    id: relativePath,
    absolutePath: `/repo/${relativePath}`,
    relativePath,
    extension: relativePath.slice(relativePath.lastIndexOf('.')),
    language: 'typescript',
    kind: 'source',
    sizeBytes: 1,
    imports: [],
    tags: [],
  };
}

describe('analyzeFiles', () => {
  const sources: Record<string, string> = {
    '/repo/src/index.ts': "import { order } from './domain/order';\nimport express from 'express';",
    '/repo/src/domain/order.ts': "export const order = 1;\nimport './missing';",
  };
  const readFile = (absolutePath: string): string => sources[absolutePath] ?? '';

  it('resolves internal edges, external packages and unresolved imports', () => {
    const { files, externalDependencies } = analyzeFiles(
      [file('src/index.ts'), file('src/domain/order.ts')],
      { readFile },
    );

    const index = files.find((f) => f.relativePath === 'src/index.ts')!;
    const internal = index.imports.find((i) => i.rawSpecifier === './domain/order')!;
    expect(internal).toMatchObject({
      isExternal: false,
      resolvedPath: 'src/domain/order.ts',
    });

    const external = index.imports.find((i) => i.rawSpecifier === 'express')!;
    expect(external).toMatchObject({ isExternal: true, packageName: 'express' });

    const order = files.find((f) => f.relativePath === 'src/domain/order.ts')!;
    const unresolved = order.imports.find((i) => i.rawSpecifier === './missing')!;
    expect(unresolved.isExternal).toBe(false);
    expect(unresolved.resolvedPath).toBeUndefined();

    expect(externalDependencies).toEqual([
      { packageName: 'express', importedByCount: 1 },
    ]);
  });

  it('passes through non-TS/JS files with no imports', () => {
    const json = { ...file('data.json'), language: 'unknown' as const };
    const { files } = analyzeFiles([json], { readFile });
    expect(files[0]?.imports).toEqual([]);
  });
});
