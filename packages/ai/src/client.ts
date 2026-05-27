import { AxioMapError, type AiConfig, type ScanResult } from '@axiomap/core';
import {
  buildDocPrompt,
  buildExplainPrompt,
  buildSummaryPrompt,
  type DocKind,
  type PromptOptions,
} from './prompt.js';
import { createProvider, type FetchFn } from './provider.js';

export interface AiClientDeps {
  /** Reads an environment variable (defaults to `process.env`). Injectable for tests. */
  getEnv?: (name: string) => string | undefined;
  fetchImpl?: FetchFn;
}

export interface AiClient {
  readonly provider: string;
  explainFindings(result: ScanResult, options?: PromptOptions): Promise<string>;
  summarizeArchitecture(result: ScanResult, options?: PromptOptions): Promise<string>;
  /** Rewrites a deterministic baseline document into a clearer one (grounded). */
  enrichDocument(
    kind: DocKind,
    baseline: string,
    result: ScanResult,
    options?: PromptOptions,
  ): Promise<string>;
}

/**
 * Creates an AI client from the (opt-in) config. Throws `AI_NOT_ENABLED` when
 * AI is off and `AI_KEY_MISSING` when a required API key is absent — the key is
 * always read from the environment, never from config.
 */
export function createAiClient(config: AiConfig, deps: AiClientDeps = {}): AiClient {
  if (!config.enabled) {
    throw new AxioMapError(
      'AI is disabled. Set `ai.enabled: true` in .axiomap/config.yml to use it.',
      'AI_NOT_ENABLED',
    );
  }

  const getEnv = deps.getEnv ?? ((name: string) => process.env[name]);
  const apiKey = getEnv(config.apiKeyEnv);
  if (config.provider !== 'local' && !apiKey) {
    throw new AxioMapError(
      `AI API key not found. Set the ${config.apiKeyEnv} environment variable.`,
      'AI_KEY_MISSING',
    );
  }

  const provider = createProvider(config, {
    ...(apiKey ? { apiKey } : {}),
    ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
  });

  return {
    provider: provider.name,
    explainFindings: (result, options) =>
      provider.complete(buildExplainPrompt(result, options)),
    summarizeArchitecture: (result, options) =>
      provider.complete(buildSummaryPrompt(result, options)),
    enrichDocument: (kind, baseline, result, options) =>
      provider.complete(buildDocPrompt(kind, baseline, result, options)),
  };
}
