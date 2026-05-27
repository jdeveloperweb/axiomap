import { describe, expect, it } from 'vitest';
import { detectModules, type SourceFile } from '../src/index.js';

function file(relativePath: string, kind: SourceFile['kind'] = 'source'): SourceFile {
  return {
    id: relativePath,
    absolutePath: `/repo/${relativePath}`,
    relativePath,
    extension: relativePath.slice(relativePath.lastIndexOf('.')),
    language: 'java',
    kind,
    sizeBytes: 1,
    imports: [],
    tags: [],
  };
}

describe('detectModules', () => {
  it('derives modules from the package structure below the common root', () => {
    const base = 'src/main/java/com/app';
    const modules = detectModules([
      file(`${base}/JavaRagApplication.java`),
      file(`${base}/api/ChatController.java`),
      file(`${base}/api/DocController.java`),
      file(`${base}/service/ChatService.java`),
      file(`${base}/model/Chunk.java`),
    ]);
    expect(modules.map((m) => m.name).sort()).toEqual(['(root)', 'api', 'model', 'service']);
    expect(modules.find((m) => m.name === 'api')?.path).toBe(`${base}/api`);
    expect(modules.every((m) => m.tags.includes('auto-detected'))).toBe(true);
  });

  it('ignores test trees so the common prefix is the real package root', () => {
    const modules = detectModules([
      file('src/main/java/com/app/api/X.java'),
      file('src/main/java/com/app/service/Y.java'),
      file('src/test/java/com/app/service/YTest.java', 'test'),
    ]);
    // Without excluding tests the prefix would collapse to `src` -> main/test.
    expect(modules.map((m) => m.name).sort()).toEqual(['api', 'service']);
  });

  it('returns no modules for an empty file set', () => {
    expect(detectModules([])).toEqual([]);
  });
});
