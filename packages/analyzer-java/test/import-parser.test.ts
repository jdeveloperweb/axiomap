import { describe, expect, it } from 'vitest';
import { parseJavaFile } from '../src/import-parser.js';

describe('parseJavaFile', () => {
  it('extracts the package and imports', () => {
    const source = [
      'package com.app.domain;',
      '',
      'import com.app.http.Req;',
      'import static com.app.util.Helpers.now;',
      'import com.app.shared.*;',
      '',
      'public class Order {}',
    ].join('\n');

    const parsed = parseJavaFile(source);
    expect(parsed.packageName).toBe('com.app.domain');
    expect(parsed.imports).toEqual([
      { path: 'com.app.http.Req', wildcard: false, isStatic: false },
      { path: 'com.app.util.Helpers.now', wildcard: false, isStatic: true },
      { path: 'com.app.shared', wildcard: true, isStatic: false },
    ]);
  });

  it('ignores imports inside comments', () => {
    const source = '// import com.fake.Thing;\n/* import com.other.X; */\nimport com.real.Y;';
    expect(parseJavaFile(source).imports).toEqual([
      { path: 'com.real.Y', wildcard: false, isStatic: false },
    ]);
  });
});
