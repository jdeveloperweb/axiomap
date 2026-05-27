import { AxioMapError, type AiConfig } from '@axiomap/core';
import type { AiPrompt } from './prompt.js';

export type FetchFn = typeof fetch;

export interface AiProvider {
  readonly name: string;
  complete(prompt: AiPrompt): Promise<string>;
}

export interface ProviderDeps {
  apiKey?: string;
  fetchImpl?: FetchFn;
}

const DEFAULT_MODEL: Record<AiConfig['provider'], string> = {
  anthropic: 'claude-3-5-sonnet-latest',
  openai: 'gpt-4o-mini',
  local: 'llama3',
};

const DEFAULT_LOCAL_BASE_URL = 'http://localhost:11434/v1';

/** Generous token budget so generated documents are not truncated. */
const MAX_TOKENS = 4096;

/**
 * Builds a provider that talks to a hosted or local model over HTTP using the
 * global `fetch` (no SDK dependency). `fetchImpl` is injectable for testing.
 */
export function createProvider(config: AiConfig, deps: ProviderDeps = {}): AiProvider {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const model = config.model ?? DEFAULT_MODEL[config.provider];

  if (config.provider === 'anthropic') {
    return {
      name: 'anthropic',
      async complete(prompt) {
        const data = await postJson(
          fetchImpl,
          'https://api.anthropic.com/v1/messages',
          {
            'content-type': 'application/json',
            'x-api-key': deps.apiKey ?? '',
            'anthropic-version': '2023-06-01',
          },
          {
            model,
            max_tokens: MAX_TOKENS,
            system: prompt.system,
            messages: [{ role: 'user', content: prompt.user }],
          },
        );
        return extractAnthropicText(data);
      },
    };
  }

  // openai and local share the OpenAI chat-completions shape.
  const baseUrl =
    config.provider === 'local'
      ? (config.baseUrl ?? DEFAULT_LOCAL_BASE_URL)
      : 'https://api.openai.com/v1';

  return {
    name: config.provider,
    async complete(prompt) {
      const headers: Record<string, string> = { 'content-type': 'application/json' };
      if (deps.apiKey) headers['authorization'] = `Bearer ${deps.apiKey}`;
      const data = await postJson(fetchImpl, `${baseUrl}/chat/completions`, headers, {
        model,
        max_tokens: MAX_TOKENS,
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
      });
      return extractOpenAiText(data);
    },
  };
}

async function postJson(
  fetchImpl: FetchFn,
  url: string,
  headers: Record<string, string>,
  body: unknown,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new AxioMapError(`AI request to ${url} failed.`, 'AI_REQUEST_FAILED', {
      cause: error,
    });
  }
  if (!response.ok) {
    const detail = await safeText(response);
    throw new AxioMapError(
      `AI request to ${url} failed with HTTP ${response.status}: ${detail}`,
      'AI_REQUEST_FAILED',
    );
  }
  try {
    return (await response.json()) as unknown;
  } catch (error) {
    throw new AxioMapError(`AI response from ${url} was not valid JSON.`, 'AI_REQUEST_FAILED', {
      cause: error,
    });
  }
}

async function safeText(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 500);
  } catch {
    return '(no body)';
  }
}

function extractAnthropicText(data: unknown): string {
  const content = isRecord(data) ? data['content'] : undefined;
  if (Array.isArray(content)) {
    const first = content[0];
    if (isRecord(first) && typeof first['text'] === 'string') return first['text'];
  }
  throw new AxioMapError('Unexpected Anthropic response shape.', 'AI_REQUEST_FAILED');
}

function extractOpenAiText(data: unknown): string {
  const choices = isRecord(data) ? data['choices'] : undefined;
  if (Array.isArray(choices)) {
    const message = isRecord(choices[0]) ? choices[0]['message'] : undefined;
    if (isRecord(message) && typeof message['content'] === 'string') return message['content'];
  }
  throw new AxioMapError('Unexpected OpenAI response shape.', 'AI_REQUEST_FAILED');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
