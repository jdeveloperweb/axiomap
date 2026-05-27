export { buildGraph, GraphIndex } from './dependency-graph.js';
export { detectCycles } from './cycle-detector.js';
export {
  assignModule,
  assignModules,
  buildModules,
  detectModules,
  moduleRole,
  ROOT_MODULE_NAME,
} from './graph-metrics.js';
