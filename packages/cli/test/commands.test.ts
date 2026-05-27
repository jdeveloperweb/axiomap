import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import pc from 'picocolors';
import { createTempRepo, type TempRepo } from '@axiomap/test-utils';
import { parseConfigYaml } from '@axiomap/core';
import { runInit } from '../src/commands/init.js';
import { runScan } from '../src/commands/scan.js';
import { runCheck } from '../src/commands/check.js';
import { runMap } from '../src/commands/map.js';
import { runAgentContext } from '../src/commands/agent-context.js';
import { EXIT } from '../src/errors.js';
import type { Ui } from '../src/ui.js';

const silentUi: Ui = {
  colors: pc.createColors(false),
  print: () => {},
  error: () => {},
  debug: () => {},
};

const boundaryConfig = `project:
  name: cli-fixture
include:
  - "src/**/*.ts"
architecture:
  boundaries:
    - id: domain-no-http
      from: src/domain/**
      cannotImport:
        - src/http/**
      severity: error
`;

let repos: TempRepo[] = [];
function repo(files: Record<string, string>): TempRepo {
  const r = createTempRepo(files);
  repos.push(r);
  return r;
}
afterEach(() => {
  for (const r of repos) r.cleanup();
  repos = [];
});

describe('runInit', () => {
  it('creates a valid config and reports directory', () => {
    const r = repo({ 'package.json': '{ "name": "@scope/demo" }' });
    runInit({ cwd: r.root }, silentUi);

    const configPath = join(r.root, '.axiomap', 'config.yml');
    expect(existsSync(configPath)).toBe(true);
    expect(existsSync(join(r.root, '.axiomap', 'reports', '.gitkeep'))).toBe(true);

    const config = parseConfigYaml(readFileSync(configPath, 'utf8'));
    expect(config.project.name).toBe('demo'); // scope stripped
  });

  it('refuses to overwrite an existing config without --force', () => {
    const r = repo({ '.axiomap/config.yml': 'project:\n  name: existing\n' });
    expect(() => runInit({ cwd: r.root }, silentUi)).toThrow(/already exists/);
    expect(() => runInit({ cwd: r.root, force: true }, silentUi)).not.toThrow();
  });
});

describe('runScan', () => {
  it('writes Markdown and JSON reports', () => {
    const r = repo({
      '.axiomap/config.yml': boundaryConfig,
      'src/domain/order.ts': "import '../http/request';\nexport const order = 1;",
      'src/http/request.ts': 'export const request = 1;',
    });
    runScan({ cwd: r.root }, silentUi);

    const jsonPath = join(r.root, '.axiomap', 'reports', 'latest.json');
    const mdPath = join(r.root, '.axiomap', 'reports', 'latest.md');
    expect(existsSync(jsonPath)).toBe(true);
    expect(existsSync(mdPath)).toBe(true);

    const report = JSON.parse(readFileSync(jsonPath, 'utf8'));
    expect(report.repository.name).toBe('cli-fixture');
    expect(report.metrics.boundaryViolations).toBe(1);
  });

  it('does not write files with write: false', () => {
    const r = repo({
      '.axiomap/config.yml': 'project:\n  name: x\ninclude:\n  - "src/**/*.ts"\n',
      'src/a.ts': 'export const a = 1;',
    });
    runScan({ cwd: r.root, write: false }, silentUi);
    expect(existsSync(join(r.root, '.axiomap', 'reports', 'latest.json'))).toBe(false);
  });
});

describe('runCheck', () => {
  it('returns exit code 1 on a boundary error violation', () => {
    const r = repo({
      '.axiomap/config.yml': boundaryConfig,
      'src/domain/order.ts': "import '../http/request';\nexport const order = 1;",
      'src/http/request.ts': 'export const request = 1;',
    });
    expect(runCheck({ cwd: r.root }, silentUi)).toBe(EXIT.findings);
  });

  it('returns exit code 0 for a clean repository', () => {
    const r = repo({
      '.axiomap/config.yml': 'project:\n  name: clean\ninclude:\n  - "src/**/*.ts"\n',
      'src/a.ts': "export const a = 1;",
      'src/b.ts': "import './a';\nexport const b = 1;",
    });
    expect(runCheck({ cwd: r.root }, silentUi)).toBe(EXIT.ok);
  });

  it('throws a readable error when config is missing', () => {
    const r = repo({ 'src/a.ts': 'export const a = 1;' });
    expect(() => runCheck({ cwd: r.root }, silentUi)).toThrow(
      expect.objectContaining({ code: 'CONFIG_NOT_FOUND' }),
    );
  });
});

describe('runMap', () => {
  it('generates CODEBASE_MAP.md and ARCHITECTURE.md', () => {
    const r = repo({
      '.axiomap/config.yml': 'project:\n  name: mapped\ninclude:\n  - "src/**/*.ts"\n',
      'src/a.ts': 'export const a = 1;',
    });
    runMap({ cwd: r.root }, silentUi);
    expect(existsSync(join(r.root, 'CODEBASE_MAP.md'))).toBe(true);
    expect(existsSync(join(r.root, 'ARCHITECTURE.md'))).toBe(true);
  });
});

describe('runAgentContext', () => {
  it('generates AGENTS.md, copilot instructions and CODEBASE_MAP.md by default', () => {
    const r = repo({
      '.axiomap/config.yml': 'project:\n  name: ctx\ninclude:\n  - "src/**/*.ts"\n',
      'src/a.ts': 'export const a = 1;',
    });
    runAgentContext({ cwd: r.root }, silentUi);
    expect(existsSync(join(r.root, 'AGENTS.md'))).toBe(true);
    expect(existsSync(join(r.root, '.github', 'copilot-instructions.md'))).toBe(true);
    expect(existsSync(join(r.root, 'CODEBASE_MAP.md'))).toBe(true);
  });

  it('honors --target copilot (only copilot instructions + map)', () => {
    const r = repo({
      '.axiomap/config.yml': 'project:\n  name: ctx\ninclude:\n  - "src/**/*.ts"\n',
      'src/a.ts': 'export const a = 1;',
    });
    runAgentContext({ cwd: r.root, target: 'copilot' }, silentUi);
    expect(existsSync(join(r.root, '.github', 'copilot-instructions.md'))).toBe(true);
    expect(existsSync(join(r.root, 'AGENTS.md'))).toBe(false);
  });
});
