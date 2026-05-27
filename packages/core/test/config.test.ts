import { describe, expect, it } from 'vitest';
import { createTempRepo } from '@axiomap/test-utils';
import {
  ConfigError,
  createDefaultConfig,
  loadConfig,
  parseConfigObject,
  parseConfigYaml,
} from '../src/index.js';

describe('config schema and defaults', () => {
  it('applies defaults when only project.name is given', () => {
    const config = parseConfigYaml('project:\n  name: demo\n');
    expect(config.project.name).toBe('demo');
    expect(config.project.root).toBe('.');
    expect(config.include).toContain('src/**/*.ts');
    expect(config.exclude).toContain('**/node_modules/**');
    expect(config.scoring.failBelow).toBe(70);
    expect(config.cycles.enabled).toBe(true);
    expect(config.output.format).toEqual(['markdown', 'json']);
  });

  it('preserves explicitly provided values', () => {
    const config = parseConfigObject({
      project: { name: 'svc', root: 'app' },
      include: ['lib/**/*.ts'],
      scoring: { failBelow: 90 },
    });
    expect(config.project.root).toBe('app');
    expect(config.include).toEqual(['lib/**/*.ts']);
    expect(config.scoring.failBelow).toBe(90);
  });

  it('requires project.name', () => {
    expect(() => parseConfigObject({ project: {} })).toThrow(ConfigError);
  });

  it('rejects invalid severity with a readable error', () => {
    let thrown: unknown;
    try {
      parseConfigObject({
        project: { name: 'x' },
        architecture: {
          boundaries: [
            { id: 'b', from: 'src/a/**', cannotImport: ['src/b/**'], severity: 'fatal' },
          ],
        },
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ConfigError);
    expect((thrown as ConfigError).code).toBe('CONFIG_INVALID');
    expect((thrown as ConfigError).message).toContain('severity');
  });

  it('rejects malformed YAML', () => {
    expect(() => parseConfigYaml('project:\n  name: : :\n   bad')).toThrow(ConfigError);
  });

  it('rejects an empty config file', () => {
    expect(() => parseConfigYaml('')).toThrow(ConfigError);
  });

  it('normalizes Windows-style paths to POSIX', () => {
    const config = parseConfigObject({
      project: { name: 'x', root: '.\\app' },
      modules: [{ name: 'domain', path: 'src\\domain' }],
      output: { reportsDir: '.axiomap\\reports' },
    });
    expect(config.project.root).toBe('app');
    expect(config.modules[0]?.path).toBe('src/domain');
    expect(config.output.reportsDir).toBe('.axiomap/reports');
  });

  it('createDefaultConfig produces a valid, fully-populated config', () => {
    const config = createDefaultConfig('my-service');
    expect(config.project.name).toBe('my-service');
    expect(config.agent.generate.agentsMd).toBe(true);
  });
});

describe('loadConfig', () => {
  it('loads .axiomap/config.yml from the repo root', () => {
    const repo = createTempRepo({
      '.axiomap/config.yml': 'project:\n  name: temp-service\n',
    });
    try {
      const { config, rootPath } = loadConfig({ cwd: repo.root });
      expect(config.project.name).toBe('temp-service');
      expect(rootPath).toBe(repo.root);
    } finally {
      repo.cleanup();
    }
  });

  it('throws CONFIG_NOT_FOUND when no config exists', () => {
    const repo = createTempRepo({ 'src/index.ts': 'export {};' });
    try {
      expect(() => loadConfig({ cwd: repo.root })).toThrow(
        expect.objectContaining({ code: 'CONFIG_NOT_FOUND' }),
      );
    } finally {
      repo.cleanup();
    }
  });

  it('loads an explicit config path', () => {
    const repo = createTempRepo({
      'custom/axiomap.yml': 'project:\n  name: explicit\n',
    });
    try {
      const { config } = loadConfig({
        cwd: repo.root,
        configPath: 'custom/axiomap.yml',
      });
      expect(config.project.name).toBe('explicit');
    } finally {
      repo.cleanup();
    }
  });
});
