import {
  assignModules,
  GraphIndex,
  moduleRole,
  type ScanResult,
} from '@axiomap/core';

export interface PromptOptions {
  /** Replace concrete file paths with stable placeholders before sending. */
  redact?: boolean;
}

export interface AiPrompt {
  system: string;
  user: string;
}

const MAX_SAMPLE_FILES = 25;
const MAX_KEY_FILES = 15;
const MAX_FILE_DEPS = 8;
const MAX_EXTERNAL = 25;

/**
 * Rich, sendable view of the analysis — enough for the model to write detailed
 * per-module and per-file documentation. Deliberately contains **no source
 * code**: only structure (modules, files, dependency edges), metrics and
 * findings. With `redact`, file paths become stable `path#N` placeholders.
 */
export function buildPayload(result: ScanResult, options: PromptOptions = {}): unknown {
  const redactor = createRedactor(options.redact ?? false);
  const { snapshot, health, config } = result;

  const index = new GraphIndex(snapshot.graph);
  const moduleConfigs = snapshot.modules.map((m) => ({
    name: m.name,
    path: m.path,
    tags: m.tags,
  }));
  const fileToModule = assignModules(snapshot.files, moduleConfigs);

  // Module -> modules it depends on (cross-module edges).
  const moduleDeps = new Map<string, Set<string>>();
  for (const edge of snapshot.graph.edges) {
    const from = fileToModule.get(edge.from);
    const to = fileToModule.get(edge.to);
    if (from && to && from !== to) {
      (moduleDeps.get(from) ?? moduleDeps.set(from, new Set()).get(from)!).add(to);
    }
  }

  const modules = snapshot.modules
    .filter((m) => m.files.length > 0)
    .map((m) => ({
      name: m.name,
      role: moduleRole(m.name),
      path: redactor(m.path),
      fileCount: m.files.length,
      inbound: m.inboundDependencies,
      outbound: m.outboundDependencies,
      instability: m.instability,
      dependsOn: [...(moduleDeps.get(m.name) ?? [])].sort(),
      files: m.files.slice(0, MAX_SAMPLE_FILES).map(redactor),
    }));

  const keyFiles = snapshot.graph.nodes
    .map((n) => ({ id: n.id, dependents: index.inboundDegree(n.id) }))
    .filter((e) => e.dependents > 0)
    .sort((a, b) => b.dependents - a.dependents || a.id.localeCompare(b.id))
    .slice(0, MAX_KEY_FILES)
    .map((e) => ({
      file: redactor(e.id),
      dependents: e.dependents,
      dependsOn: index.dependencies(e.id).slice(0, MAX_FILE_DEPS).map(redactor),
    }));

  return {
    project: config.project.name,
    description: config.project.description,
    health: { score: health.score, grade: health.grade, factors: health.factors },
    metrics: snapshot.metrics,
    languages: snapshot.languageProfiles,
    modules,
    keyFiles,
    cycles: snapshot.cycles.map((c) => c.files.map(redactor)),
    externalDependencies: snapshot.externalDependencies.slice(0, MAX_EXTERNAL),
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
      'Write a clear project overview for a new contributor (roughly 250–450 ' +
      'words): what the project does, the stack, each module and its role, how the ' +
      'modules depend on each other, the key files, and the main risks. Use the ' +
      'concrete data below; do not invent anything.\n\n' +
      `Analysis:\n${JSON.stringify(payload, null, 2)}`,
  };
}

/** Kinds of generated document the AI can enrich. */
export type DocKind = 'agents' | 'architecture' | 'codebase-map';

const DOC_GUIDANCE: Record<DocKind, string> = {
  agents:
    'a detailed AGENTS.md that instructs AI coding agents working in this repo. ' +
    'Include: a project overview (what it does, from the description/stack); the ' +
    'stack; build/test/lint commands; a **"## Modules"** section with a subsection ' +
    'per module describing its responsibility (use its role), the kinds of files ' +
    'it holds (cite real file names) and which modules it depends on; the key ' +
    '(most-depended-upon) files and why they matter; the architecture rules and ' +
    'critical paths; a "Before changing code" checklist; and "What to avoid". ' +
    'Follow good prompt-engineering structure with clear, imperative sections.',
  architecture:
    'a detailed ARCHITECTURE.md specification. Include: purpose; stack; a layering ' +
    'overview explaining the dependency direction via the instability values; a ' +
    'subsection **per module** (responsibility/role, notable files, what it depends ' +
    'on, instability); the key files and their impact; any cycles; risks; and ' +
    'concrete next steps.',
  'codebase-map':
    'a detailed CODEBASE_MAP.md that helps a newcomer navigate the repo. Include: ' +
    'a summary; a subsection per module listing its notable files (real names) and ' +
    'what each area is responsible for, plus which modules it connects to; the key ' +
    '(most-depended-upon) files; and the main external dependencies grouped by area.',
};

/**
 * Builds a prompt that asks the model to rewrite a deterministic baseline
 * document into a richer, more detailed one — grounded strictly on the analysis
 * and baseline (so it cannot invent files, modules, numbers, commands or rules).
 */
export function buildDocPrompt(
  kind: DocKind,
  baseline: string,
  result: ScanResult,
  options: PromptOptions = {},
): AiPrompt {
  const payload = buildPayload(result, options);
  return {
    system:
      'You are a senior engineer writing precise, detailed project documentation. ' +
      'Use ONLY the facts in the provided analysis and baseline document — never ' +
      'invent files, modules, numbers, commands or rules, but DO use every relevant ' +
      'detail in the analysis (module files, dependencies, key files, instability). ' +
      'Prefer specific, concrete statements over generic ones. Output ' +
      'GitHub-flavored Markdown.',
    user:
      `Write ${DOC_GUIDANCE[kind]}\n\n` +
      'Be thorough: expand each section with the concrete data below (name real ' +
      'modules and files, cite dependency relationships and instability). The ' +
      'baseline shows the required structure; produce a richer, more useful ' +
      'version — do not just copy it, and do not omit any module that has files.\n\n' +
      `## Analysis (JSON)\n${JSON.stringify(payload, null, 2)}\n\n` +
      `## Baseline document\n${baseline}`,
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
