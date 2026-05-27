import { axioMapConfigSchema, type AxioMapConfig } from './schema.js';

/**
 * Builds a fully-resolved default configuration for the given project name by
 * running an otherwise-empty config through the schema, applying all defaults.
 */
export function createDefaultConfig(projectName: string): AxioMapConfig {
  return axioMapConfigSchema.parse({ project: { name: projectName } });
}
