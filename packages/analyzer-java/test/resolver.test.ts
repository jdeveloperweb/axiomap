import { describe, expect, it } from 'vitest';
import { resolveJavaImport } from '../src/resolver.js';

const known = new Set([
  'src/main/java/com/app/Main.java',
  'src/main/java/com/app/domain/Order.java',
  'src/main/java/com/app/http/Req.java',
  'src/main/java/com/app/http/Res.java',
  'src/main/java/com/app/util/Outer.java',
  'com/lib/Helper.java',
]);
const ctx = { knownFiles: known };

const imp = (path: string, opts: Partial<{ wildcard: boolean; isStatic: boolean }> = {}) => ({
  path,
  wildcard: opts.wildcard ?? false,
  isStatic: opts.isStatic ?? false,
});

describe('resolveJavaImport', () => {
  it('resolves a class FQN under a Maven source root', () => {
    expect(resolveJavaImport(imp('com.app.domain.Order'), ctx)).toMatchObject({
      resolvedPaths: ['src/main/java/com/app/domain/Order.java'],
      isExternal: false,
    });
  });

  it('resolves a class at the repo root', () => {
    expect(resolveJavaImport(imp('com.lib.Helper'), ctx).resolvedPaths).toEqual([
      'com/lib/Helper.java',
    ]);
  });

  it('resolves wildcard imports to internal classes in the package', () => {
    expect(resolveJavaImport(imp('com.app.http', { wildcard: true }), ctx).resolvedPaths).toEqual([
      'src/main/java/com/app/http/Req.java',
      'src/main/java/com/app/http/Res.java',
    ]);
  });

  it('resolves a static import by dropping the member', () => {
    expect(
      resolveJavaImport(imp('com.app.util.Outer.CONST', { isStatic: true }), ctx).resolvedPaths,
    ).toEqual(['src/main/java/com/app/util/Outer.java']);
  });

  it('resolves a nested class to its outer file', () => {
    expect(resolveJavaImport(imp('com.app.util.Outer.Inner'), ctx).resolvedPaths).toEqual([
      'src/main/java/com/app/util/Outer.java',
    ]);
  });

  it('marks unknown imports as external grouped by package prefix', () => {
    expect(resolveJavaImport(imp('java.util.List'), ctx)).toMatchObject({
      isExternal: true,
      packageName: 'java.util',
    });
  });
});
