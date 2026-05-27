import type { ScanResult } from '@axiomap/core';

export interface PromptOptions {
  /** Replace concrete file paths with stable placeholders before sending. */
  redact?: boolean;
}

export interface AiPrompt {
  system: string;
  user: string;
}

/**
 * Compact, sendable view of the analysis. Deliberately contains **no source
 * code** — only findings, metrics, scores and module shape. With `redact`,
 * file paths are replaced by stable `path#N` placeholders.
 */
export function buildPayload(result: ScanResult, options: PromptOptions = {}): unknown {
  const redactor = createRedactor(options.redact ?? false);
  const { snapshot, health, config } = result;

  return {
    project: config.project.name,
    health: { score: health.score, grade: health.grade },
    metrics: snapshot.metrics,
    modules: snapshot.modules.map((m) => ({
      name: m.name,
      path: redactor(m.path),
      files: m.files.length,
      instability: m.instability,
    })),
    findings: snapshot.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      title: f.title,
      description: redactor(f.description),
      file: f.evidence[0]?.file ? redactor(f.evidence[0].file) : undefined,
    })),
  };
}

const SYSTEM_PROMPT =
  'You are a staff software engineer reviewing a deterministic architecture ' +
  'analysis produced by AxioMap. Be concise, concrete and actionable. Do not ' +
  'invent files or rules that are not in the provided data.';

/** Builds a prompt asking the model to explain the findings and how to fix them. */
export function buildExplainPrompt(result: ScanResult, options: PromptOptions = {}): AiPrompt {
  const payload = buildPayload(result, options);
  return {
    system: SYSTEM_PROMPT,
    user:
      'Explain the most important architecture findings below in plain language, ' +
      'grouped by severity, and suggest a concrete fix for each. End with the ' +
      'single highest-priority action.\n\n' +
      `Analysis:\n${JSON.stringify(payload, null, 2)}`,
  };
}

/** Builds a prompt asking the model to summarize the architecture. */
export function buildSummaryPrompt(result: ScanResult, options: PromptOptions = {}): AiPrompt {
  const payload = buildPayload(result, options);
  return {
    system: SYSTEM_PROMPT,
    user:
      'Summarize this codebase architecture for a new contributor in under 200 ' +
      'words: the modules, how they depend on each other, and the main risks.\n\n' +
      `Analysis:\n${JSON.stringify(payload, null, 2)}`,
  };
}

/** Returns a function that redacts file paths to stable `path#N` placeholders. */
function createRedactor(enabled: boolean): (text: string) => string {
  if (!enabled) return (text) => text;
  const map = new Map<string, string>();
  // Matches path-like tokens (containing a slash and a file-ish segment).
  const pathPattern = /[\w@./-]*\/[\w.-]+/g;
  return (text) =>
    text.replace(pathPattern, (match) => {
      let placeholder = map.get(match);
      if (!placeholder) {
        placeholder = `path#${map.size + 1}`;
        map.set(match, placeholder);
      }
      return placeholder;
    });
}
