import { describe, expect, it } from 'vitest';
import type { SourceFile } from '@axiomap/core';
import { analyzeJavaFiles } from '../src/java-analyzer.js';

function file(relativePath: string): SourceFile {
  return {
    id: relativePath,
    absolutePath: `/repo/${relativePath}`,
    relativePath,
    extension: '.java',
    language: 'java',
    kind: 'source',
    sizeBytes: 1,
    imports: [],
    tags: [],
  };
}

const base = 'src/main/java/com/app';
const sources: Record<string, string> = {
  [`/repo/${base}/domain/Order.java`]: [
    'package com.app.domain;',
    'import com.app.http.Req;',
    'import java.util.List;',
    'public class Order {}',
  ].join('\n'),
  [`/repo/${base}/http/Req.java`]: 'package com.app.http;\npublic class Req {}',
};
const readFile = (p: string): string => sources[p] ?? '';

describe('analyzeJavaFiles', () => {
  const { files, externalDependencies } = analyzeJavaFiles(
    [file(`${base}/domain/Order.java`), file(`${base}/http/Req.java`)],
    { readFile },
  );
  const order = files.find((f) => f.relativePath === `${base}/domain/Order.java`)!;

  it('resolves an internal import to the class file', () => {
    const internal = order.imports.find((i) => !i.isExternal);
    expect(internal?.resolvedPath).toBe(`${base}/http/Req.java`);
  });

  it('marks JDK/third-party imports as external', () => {
    expect(order.imports.find((i) => i.isExternal)?.packageName).toBe('java.util');
    expect(externalDependencies).toEqual([{ packageName: 'java.util', importedByCount: 1 }]);
  });
});
