# Optional AI

AxioMap is **deterministic and works fully without AI**. The AI integration is
**opt-in, disabled by default, and isolated** in the `@axiomap/ai` package — the
core never imports it and never makes network calls.

When enabled, `axiomap explain` uses a model to explain findings or summarize
the architecture, based on the analysis data (findings, metrics, modules) —
**never your source code**.

## Enable it

```bash
# at init time
axiomap init --ai --ai-provider anthropic   # or openai | local
```

Or add the block to `.axiomap/config.yml`:

```yaml
ai:
  enabled: true
  provider: anthropic # anthropic | openai | local
  apiKeyEnv: ANTHROPIC_API_KEY # name of the env var holding the key
  model: claude-3-5-sonnet-latest # optional; provider default otherwise
  # baseUrl: http://localhost:11434/v1   # for provider: local (OpenAI-compatible)
  features:
    explainFindings: true
    summarizeArchitecture: true
```

The **API key is read from the environment variable named by `apiKeyEnv`** and
is **never stored in config**. Set it before running:

```bash
export ANTHROPIC_API_KEY=sk-...   # or OPENAI_API_KEY, etc.
axiomap explain
```

## Commands

```bash
axiomap explain              # explain the current findings
axiomap explain --summary    # summarize the architecture instead
axiomap explain --redact     # replace file paths with placeholders before sending
axiomap explain --dry-run    # print EXACTLY what would be sent — no provider call, no key
```

`--dry-run` is the transparency switch: it shows the full prompt so you can see
what would leave your machine before anything is sent.

## Providers

| Provider    | Endpoint                                  | Key env (default)   |
| ----------- | ----------------------------------------- | ------------------- |
| `anthropic` | `api.anthropic.com/v1/messages`           | `ANTHROPIC_API_KEY` |
| `openai`    | `api.openai.com/v1/chat/completions`      | `OPENAI_API_KEY`    |
| `local`     | `baseUrl` (OpenAI-compatible, e.g. Ollama) | `AXIOMAP_AI_KEY`*   |

\* `local` does not require a key.

## Privacy

- Only the analysis summary is sent — **no source code**.
- Use `--redact` to replace file paths with `path#N` placeholders.
- Use `provider: local` to keep everything on your machine.
- Use `--dry-run` to inspect the payload first.
