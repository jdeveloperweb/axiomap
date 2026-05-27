import { describe, expect, it } from 'vitest';
import { parseConfigObject, type AiConfig, type ScanResult } from '@axiomap/core';
import { buildExplainPrompt, createAiClient, type FetchFn } from '../src/index.js';

function makeResult(): ScanResult {
  const config = parseConfigObject({ project: { name: 'demo' } });
  return {
    config,
    health: { score: 90, grade: 'A', factors: [] },
    snapshot: {
      rootPath: '/repo',
      packageManager: 'pnpm',
      languageProfiles: [{ language: 'typescript', fileCount: 1 }],
      files: [],
      modules: [
        {
          id: 'domain',
          name: 'domain',
          path: 'src/domain',
          files: ['src/domain/order.ts'],
          tags: [],
          inboundDependencies: 0,
          outboundDependencies: 0,
          instability: 0,
        },
      ],
      graph: { nodes: [], edges: [] },
      cycles: [],
      externalDependencies: [],
      findings: [
        {
          id: 'f1',
          ruleId: 'architecture-boundary',
          title: 'Boundary violation',
          description: 'src/domain/order.ts imports the http layer',
          severity: 'error',
          category: 'architecture',
          evidence: [{ file: 'src/domain/order.ts', message: 'x' }],
        },
      ],
      metrics: {
        filesAnalyzed: 1,
        modulesDetected: 1,
        edgesDetected: 0,
        circularDependencies: 0,
        boundaryViolations: 1,
        criticalFilesWithoutTests: 0,
      },
      generatedAt: '2026-01-01T00:00:00.000Z',
    },
  };
}

function recordingFetch(body: unknown): {
  fetchImpl: FetchFn;
  calls: Array<{ url: string; init: RequestInit | undefined }>;
} {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
  const fetchImpl = ((url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  }) as unknown as FetchFn;
  return { fetchImpl, calls };
}

const result = makeResult();

describe('buildExplainPrompt', () => {
  it('includes the project and findings, never source code', () => {
    const prompt = buildExplainPrompt(result);
    expect(prompt.user).toContain('demo');
    expect(prompt.user).toContain('src/domain/order.ts');
  });

  it('redacts file paths when requested', () => {
    const prompt = buildExplainPrompt(result, { redact: true });
    expect(prompt.user).not.toContain('src/domain/order.ts');
    expect(prompt.user).toContain('path#');
  });
});

describe('createAiClient', () => {
  it('throws AI_NOT_ENABLED when AI is disabled', () => {
    const disabled = parseConfigObject({ project: { name: 'x' } }).ai;
    expect(() => createAiClient(disabled)).toThrow(
      expect.objectContaining({ code: 'AI_NOT_ENABLED' }),
    );
  });

  it('throws AI_KEY_MISSING for a hosted provider without a key', () => {
    const ai: AiConfig = { ...result.config.ai, enabled: true, provider: 'anthropic' };
    expect(() => createAiClient(ai, { getEnv: () => undefined })).toThrow(
      expect.objectContaining({ code: 'AI_KEY_MISSING' }),
    );
  });

  it('calls the Anthropic endpoint and returns the text', async () => {
    const ai: AiConfig = { ...result.config.ai, enabled: true, provider: 'anthropic' };
    const { fetchImpl, calls } = recordingFetch({ content: [{ text: 'explained.' }] });
    const client = createAiClient(ai, { getEnv: () => 'secret-key', fetchImpl });

    const text = await client.explainFindings(result);
    expect(text).toBe('explained.');
    expect(calls[0]?.url).toContain('api.anthropic.com');
    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers['x-api-key']).toBe('secret-key');
  });

  it('calls an OpenAI-compatible endpoint for the openai provider', async () => {
    const ai: AiConfig = { ...result.config.ai, enabled: true, provider: 'openai' };
    const { fetchImpl, calls } = recordingFetch({
      choices: [{ message: { content: 'summary.' } }],
    });
    const client = createAiClient(ai, { getEnv: () => 'k', fetchImpl });

    const text = await client.summarizeArchitecture(result);
    expect(text).toBe('summary.');
    expect(calls[0]?.url).toContain('/chat/completions');
  });

  it('enrichDocument grounds the model on the baseline + analysis', async () => {
    const ai: AiConfig = { ...result.config.ai, enabled: true, provider: 'anthropic' };
    const { fetchImpl, calls } = recordingFetch({ content: [{ text: '# Enriched\n' }] });
    const client = createAiClient(ai, { getEnv: () => 'k', fetchImpl });

    const out = await client.enrichDocument('agents', '# Baseline AGENTS', result);
    expect(out).toBe('# Enriched\n');
    const body = JSON.parse(String(calls[0]?.init?.body));
    const userMessage = body.messages[0].content as string;
    expect(userMessage).toContain('# Baseline AGENTS'); // baseline is passed
    expect(userMessage).toContain('demo'); // analysis payload is included
  });
});
