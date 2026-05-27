import { describe, expect, it } from 'vitest';
import {
  parseConfigObject,
  runAnalysis,
  type LoadedConfig,
  type ScanResult,
} from '@axiomap/core';
import { analyzeFiles } from '@axiomap/analyzer-typescript';
import { fixturePath } from '@axiomap/test-utils';
import {
  getAgentInstructions,
  getArchitectureViolations,
  getCodebaseMap,
  getCriticalFiles,
  getModuleDependencies,
  getPrRiskScore,
} from '../src/tools.js';
import { createMcpServer } from '../src/server.js';

const config = parseConfigObject({
  project: { name: 'boundary-violation-ts' },
  include: ['src/**/*.ts'],
  modules: [
    { name: 'domain', path: 'src/domain' },
    { name: 'http', path: 'src/http' },
    { name: 'payments', path: 'src/payments' },
  ],
  architecture: {
    boundaries: [
      { id: 'domain-no-http', from: 'src/domain/**', cannotImport: ['src/http/**'], severity: 'error' },
    ],
  },
  criticalPaths: [{ path: 'src/payments/**', reason: 'Payments' }],
});

const rootPath = fixturePath('boundary-violation-ts');
const result: ScanResult = runAnalysis({
  rootPath,
  config,
  analyze: (files, options) => analyzeFiles(files, options),
  respectGitignore: false,
  generatedAt: '2026-01-01T00:00:00.000Z',
});
const loaded: LoadedConfig = { config, configPath: `${rootPath}/.axiomap/config.yml`, rootPath };

describe('MCP tools', () => {
  it('get_codebase_map summarizes modules', () => {
    const out = getCodebaseMap(result);
    expect(out.summary).toContain('boundary-violation-ts');
    expect(out.modules.map((m) => m.name)).toContain('domain');
  });

  it('get_module_dependencies reports cross-module edges', () => {
    const out = getModuleDependencies(result, 'domain');
    expect(out.module).toBe('domain');
    // domain/order imports http/request -> domain depends on http.
    expect(out.dependsOn).toContain('http');
  });

  it('get_architecture_violations filters by severity', () => {
    const errors = getArchitectureViolations(result, 'error');
    expect(errors.findings.length).toBeGreaterThanOrEqual(1);
    expect(errors.findings.every((f) => f.severity === 'error')).toBe(true);
  });

  it('get_critical_files flags the untested payments file', () => {
    const out = getCriticalFiles(result);
    const processor = out.criticalPaths.find((c) => c.file === 'src/payments/processor.ts');
    expect(processor?.tested).toBe(false);
  });

  it('get_pr_risk_score scores changed files', () => {
    const out = getPrRiskScore(result, ['src/payments/processor.ts']);
    expect(out.score).toBeGreaterThan(0);
    expect(['low', 'medium', 'high', 'critical']).toContain(out.risk);
  });

  it('get_agent_instructions returns AGENTS.md content for claude', () => {
    expect(getAgentInstructions(result, 'claude').instructions).toContain('# AGENTS.md');
    expect(getAgentInstructions(result, 'copilot').instructions).toContain('Copilot');
  });
});

describe('createMcpServer', () => {
  it('constructs a server without throwing', () => {
    const server = createMcpServer({ loaded, result });
    expect(server).toBeDefined();
    expect(typeof server.connect).toBe('function');
  });
});
