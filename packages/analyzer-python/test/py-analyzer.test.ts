import { describe, expect, it } from 'vitest';
import type { SourceFile } from '@axiomap/core';
import { analyzePythonFiles } from '../src/py-analyzer.js';

function file(relativePath: string): SourceFile {
  return {
    id: relativePath,
    absolutePath: `/repo/${relativePath}`,
    relativePath,
    extension: '.py',
    language: 'python',
    kind: 'source',
    sizeBytes: 1,
    imports: [],
    tags: [],
  };
}

const sources: Record<string, string> = {
  '/repo/app/domain/order.py': [
    'from .money import Money',
    'from ..http.req import Request',
    'import requests',
  ].join('\n'),
  '/repo/app/domain/money.py': 'class Money: pass',
  '/repo/app/http/req.py': 'class Request: pass',
  '/repo/app/pkg/__init__.py': '',
  '/repo/app/pkg/sub.py': 'x = 1',
  '/repo/app/uses_pkg.py': 'from .pkg import sub',
};

const readFile = (absolutePath: string): string => sources[absolutePath] ?? '';

describe('analyzePythonFiles', () => {
  const files = [
    file('app/domain/order.py'),
    file('app/domain/money.py'),
    file('app/http/req.py'),
    file('app/pkg/__init__.py'),
    file('app/pkg/sub.py'),
    file('app/uses_pkg.py'),
  ];
  const { files: analyzed, externalDependencies } = analyzePythonFiles(files, { readFile });

  const importsOf = (path: string) =>
    analyzed.find((f) => f.relativePath === path)?.imports ?? [];

  it('resolves relative imports to internal files', () => {
    const order = importsOf('app/domain/order.py');
    const targets = order.filter((i) => !i.isExternal).map((i) => i.resolvedPath);
    expect(targets).toContain('app/domain/money.py');
    expect(targets).toContain('app/http/req.py');
  });

  it('marks third-party imports as external', () => {
    const order = importsOf('app/domain/order.py');
    expect(order.find((i) => i.isExternal)?.packageName).toBe('requests');
    expect(externalDependencies).toEqual([{ packageName: 'requests', importedByCount: 1 }]);
  });

  it('resolves `from .pkg import sub` to the submodule file', () => {
    const targets = importsOf('app/uses_pkg.py').map((i) => i.resolvedPath);
    expect(targets).toContain('app/pkg/sub.py');
  });
});
