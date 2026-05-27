export {
  axioMapConfigSchema,
  severitySchema,
  formatConfigIssues,
  DEFAULT_INCLUDE,
  DEFAULT_EXCLUDE,
  DEFAULT_TEST_PATTERNS,
} from './schema.js';
export type {
  AxioMapConfig,
  BoundaryRuleConfig,
  ModuleConfig,
  CriticalPathConfig,
  ScoringConfig,
  AgentConfig,
  AiConfig,
} from './schema.js';
export { createDefaultConfig } from './default-config.js';
export { renderConfigTemplate } from './template.js';
export type { ConfigTemplateOptions, ConfigTemplateAi } from './template.js';
export {
  loadConfig,
  parseConfigObject,
  parseConfigYaml,
  CONFIG_SEARCH_PATHS,
} from './load-config.js';
export type { LoadConfigOptions, LoadedConfig } from './load-config.js';
