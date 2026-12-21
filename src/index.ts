// Core shell (theme-agnostic layouts, preference hooks, resilience & feedback primitives)
export * from './shell/index.js';

// Namespaced runtime modules (import subpaths `@qozara/pwa-kit/update`, `/agent-bridge`, `/sync`, `/ai`, `/vite` for direct tree-shaken imports)
export * as pwaUpdate from './update/index.js';
export * as pwaAgentBridge from './agent-bridge/index.js';
