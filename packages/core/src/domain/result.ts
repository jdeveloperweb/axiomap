import type { AxioMapConfig } from '../config/schema.js';
import type { ArchitectureHealthScore, RepositorySnapshot } from './types.js';

/**
 * The complete result of analyzing a repository: the configuration used, the
 * deterministic snapshot (files, graph, cycles, modules, findings, metrics)
 * and the computed architecture health score. This is what reporters and the
 * CLI consume.
 */
export interface ScanResult {
  config: AxioMapConfig;
  snapshot: RepositorySnapshot;
  health: ArchitectureHealthScore;
}
