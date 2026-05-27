/**
 * @axiomap/ai — optional, opt-in AI explanations.
 *
 * This package is loaded only when `ai.enabled` is true. The deterministic
 * `@axiomap/core` never imports it, so the core stays free of any AI/network
 * dependency. API keys are read from the environment, never stored in config.
 */

export {
  buildPayload,
  buildExplainPrompt,
  buildSummaryPrompt,
  buildDocPrompt,
} from './prompt.js';
export type { AiPrompt, PromptOptions, DocKind } from './prompt.js';
export { createProvider } from './provider.js';
export type { AiProvider, ProviderDeps, FetchFn } from './provider.js';
export { createAiClient } from './client.js';
export type { AiClient, AiClientDeps } from './client.js';
