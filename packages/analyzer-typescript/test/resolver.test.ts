import { describe, expect, it } from 'vitest';
import { parsePackageName, resolveImport } from '../src/resolver.js';

const known = new Set([
  'src/index.ts',
  'src/domain/order.ts',
  'src/domain/index.ts',
  'src/http/server.tsx',
  'src/utils/math.js',
]);

describe('resolveImport', () => {
  it('resolves a relative .ts file', () => {
    const r = resolveImport('src/index.ts', './domain/order', { knownFiles: known });
    expect(r).toMatchObject({ resolved: true, isExternal: false, resolvedPath: 'src/domain/order.ts' });
  });

  it('resolves a directory to its index file', () => {
    const r = resolveImport('src/index.ts', './domain', { knownFiles: known });
    expect(r.resolvedPath).toBe('src/domain/index.ts');
  });

  it('resolves a parent-relative import', () => {
    const r = resolveImport('src/domain/order.ts', '../utils/math', {
      knownFiles: known,
    });
    expect(r.resolvedPath).toBe('src/utils/math.js');
  });

  it('maps an ESM-style .js specifier to the .ts source', () => {
    const r = resolveImport('src/index.ts', './domain/order.js', {
      knownFiles: known,
    });
    expect(r.resolvedPath).toBe('src/domain/order.ts');
  });

  it('resolves an explicit extension', () => {
    const r = resolveImport('src/index.ts', './http/server.tsx', {
      knownFiles: known,
    });
    expect(r.resolvedPath).toBe('src/http/server.tsx');
  });

  it('marks bare specifiers as external packages', () => {
    expect(resolveImport('src/index.ts', 'express', { knownFiles: known })).toMatchObject({
      isExternal: true,
      packageName: 'express',
    });
    expect(
      resolveImport('src/index.ts', '@scope/pkg/sub', { knownFiles: known }),
    ).toMatchObject({ isExternal: true, packageName: '@scope/pkg' });
  });

  it('resolves a tsconfig alias to an internal file', () => {
    const r = resolveImport('src/http/server.tsx', '@/domain/order', {
      knownFiles: known,
      aliases: { '@/*': 'src/*' },
    });
    expect(r.resolvedPath).toBe('src/domain/order.ts');
  });

  it('reports an unresolved relative import as internal-but-unresolved', () => {
    const r = resolveImport('src/index.ts', './missing', { knownFiles: known });
    expect(r).toMatchObject({ resolved: false, isExternal: false });
    expect(r.resolvedPath).toBeUndefined();
  });
});

describe('parsePackageName', () => {
  it('handles scoped and unscoped packages', () => {
    expect(parsePackageName('react')).toBe('react');
    expect(parsePackageName('react-dom/client')).toBe('react-dom');
    expect(parsePackageName('@scope/pkg/deep/path')).toBe('@scope/pkg');
  });
});
