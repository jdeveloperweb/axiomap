import { describe, expect, it } from 'vitest';
import { detectStack, moduleRole, type ExternalDependency } from '../src/index.js';

function deps(...names: string[]): ExternalDependency[] {
  return names.map((packageName) => ({ packageName, importedByCount: 1 }));
}

describe('detectStack', () => {
  it('maps JVM dependencies to a friendly stack', () => {
    const stack = detectStack(
      deps('org.springframework', 'dev.langchain4j', 'jakarta.persistence', 'lombok.Data'),
    );
    const names = stack.map((s) => s.name);
    expect(names).toContain('Spring');
    expect(names).toContain('LangChain4j');
    expect(names).toContain('Jakarta Persistence (JPA)');
    expect(names).toContain('Lombok');
  });

  it('maps JS/Python dependencies and de-duplicates', () => {
    const stack = detectStack(deps('react', 'react-dom', 'vite', 'fastapi'));
    const names = stack.map((s) => s.name);
    expect(names.filter((n) => n === 'React')).toHaveLength(1);
    expect(names).toEqual(expect.arrayContaining(['React', 'Vite', 'FastAPI']));
  });

  it('returns nothing for unknown dependencies', () => {
    expect(detectStack(deps('com.acme.internal'))).toEqual([]);
  });
});

describe('moduleRole', () => {
  it('infers roles from common folder names', () => {
    expect(moduleRole('api')).toBe('HTTP / API adapter');
    expect(moduleRole('controller')).toBe('HTTP / API adapter');
    expect(moduleRole('service')).toBe('Business logic');
    expect(moduleRole('repository')).toBe('Data access');
    expect(moduleRole('model')).toBe('Domain / data model');
    expect(moduleRole('config')).toBe('Configuration');
    expect(moduleRole('util')).toBe('Utilities / infrastructure');
    expect(moduleRole('components')).toBe('UI / presentation');
    expect(moduleRole('weird')).toBe('Module');
  });
});
