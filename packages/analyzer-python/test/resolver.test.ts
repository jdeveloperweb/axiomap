import { describe, expect, it } from 'vitest';
import { resolvePythonImport } from '../src/resolver.js';

const known = new Set([
  'app/__init__.py',
  'app/domain/__init__.py',
  'app/domain/order.py',
  'app/domain/money.py',
  'app/http/req.py',
  'src/lib/util.py',
]);
const ctx = { knownFiles: known };

describe('resolvePythonImport', () => {
  it('resolves an absolute module to its file', () => {
    expect(
      resolvePythonImport('app/main.py', { module: 'app.domain.order', level: 0 }, ctx),
    ).toMatchObject({ resolved: true, resolvedPath: 'app/domain/order.py' });
  });

  it('resolves a package to its __init__.py', () => {
    expect(
      resolvePythonImport('app/main.py', { module: 'app.domain', level: 0 }, ctx).resolvedPath,
    ).toBe('app/domain/__init__.py');
  });

  it('resolves via the src/ source root', () => {
    expect(
      resolvePythonImport('app/main.py', { module: 'lib.util', level: 0 }, ctx).resolvedPath,
    ).toBe('src/lib/util.py');
  });

  it('resolves a single-dot relative import', () => {
    expect(
      resolvePythonImport('app/domain/order.py', { module: 'money', level: 1 }, ctx).resolvedPath,
    ).toBe('app/domain/money.py');
  });

  it('resolves a two-dot relative import', () => {
    expect(
      resolvePythonImport('app/domain/order.py', { module: 'http.req', level: 2 }, ctx).resolvedPath,
    ).toBe('app/http/req.py');
  });

  it('marks unknown absolute modules as external', () => {
    expect(
      resolvePythonImport('app/main.py', { module: 'requests', level: 0 }, ctx),
    ).toMatchObject({ isExternal: true, packageName: 'requests' });
  });

  it('reports an unresolved relative import as internal-but-unresolved', () => {
    const r = resolvePythonImport('app/main.py', { module: 'missing', level: 1 }, ctx);
    expect(r).toMatchObject({ resolved: false, isExternal: false });
  });
});
