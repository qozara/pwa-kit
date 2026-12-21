# `@qozara/pwa-kit`

Unified, single-package toolkit for Qozara local-first Progressive Web Apps (PWAs).

One repository, one npm package, one version number — with tree-shaken subpath exports and optional peer dependencies (`react`, `vite`).

---

## Subpath Exports

| Import Path | Runtime | Description |
| :--- | :--- | :--- |
| **`@qozara/pwa-kit`** | Browser + React 18/19 | Re-exports core shell primitives plus namespaced `pwaUpdate` and `pwaAgentBridge` (never imports Node-only `./vite`). |
| **`@qozara/pwa-kit/vite`** | Node / Vite 5–7 | `qozaraPwaVersionPlugin`, `createAgentManifestFields`, `resolveGitVersion`, `PWA_VERSION_GLOB_IGNORES`, and `PWA_VERCEL_NO_CACHE_HEADERS`. |
| **`@qozara/pwa-kit/update`** | Browser + React 18/19 | iOS-resilient dual-layer `PwaUpdateManager`, `PwaUpdateProvider`, `usePwaUpdate`, `PwaUpdateBanner`, and `VersionCheckControl`. |
| **`@qozara/pwa-kit/agent-bridge`** | Browser + React 18/19 | Zero-backend Bring-Your-Own-Agent (BYOA) bridge (`#qozara_cmd` hash, Android `share_target`, single signed iOS Shortcut + clipboard handoff, WebMCP, diagnostics, `AgentSetupWizard`, `AgentIngressBanner`, `AgentPasteButton`). |
| **`@qozara/pwa-kit/shell`** | Browser + React 18/19 | `useThemePreference`, `useLocalePreference`, `SettingsShell` (`modal \| drawer \| page`), `SettingsSection`, `UserIdentityCard`, `AppearanceLanguageSection`, `AboutUpdatesSection`, `PwaErrorBoundary`, `ConfirmDialogProvider`, `OnlineRequiredDialog`, EN/ES labels, `sanitizeExternalUrl`. |
| **`@qozara/pwa-kit/sync`** | Browser + React 18/19 | `useOnlineHeartbeat`, `useSyncOrchestrator` (Web Locks + trailing queue), `SyncStatusBadge`, `SyncInspectorPopover`, `SyncGlyph`, `StatusDot`, `DiagnosticRow`, `SyncTimestamp`, `SchemaRemediationModal`, `StorageConnectionSection`, `ProviderCard`, `DatabaseRecoveryScreen`. |
| **`@qozara/pwa-kit/ai`** | Browser + React 18/19 | `AiIntelligenceSection` (master toggle, provider selector, decoupled Google Cloud AI identity card, BYOK API key form, Ollama server settings). |
| **`@qozara/pwa-kit/styles.css`** | CSS | Theme-agnostic semantic `--qozara-*` custom properties with light/dark (`.dark`) defaults, WCAG AA contrast, 24px touch targets, and `prefers-reduced-motion` support. |

---

## Quickstart

### 1. Vite Configuration (`vite.config.ts`)

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { qozaraPwaVersionPlugin, PWA_VERSION_GLOB_IGNORES } from '@qozara/pwa-kit/vite';

export default defineConfig({
  plugins: [
    react(),
    qozaraPwaVersionPlugin({ defineKey: '__APP_VERSION__' }),
    VitePWA({
      registerType: 'prompt',
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        globIgnores: [...PWA_VERSION_GLOB_IGNORES],
        navigateFallback: 'index.html',
      },
    }),
  ],
});
```

### 2. Stylesheet & Brand Tokens (`src/index.css`)

```css
@import '@qozara/pwa-kit/styles.css';

:root {
  --qozara-accent: #0f766e;
  --qozara-accent-fg: #ffffff;
}

.dark {
  --qozara-accent: #2dd4bf;
  --qozara-accent-fg: #042f2e;
}
```

### 3. Update Manager (`@qozara/pwa-kit/update`)

```tsx
import { registerSW } from 'virtual:pwa-register';
import { PwaUpdateProvider, createPwaUpdateManager } from '@qozara/pwa-kit/update';

const pwaManager = createPwaUpdateManager({ currentVersion: __APP_VERSION__ });

export function App() {
  return (
    <PwaUpdateProvider manager={pwaManager} registerSW={registerSW}>
      <MyRoutes />
    </PwaUpdateProvider>
  );
}
```

---

## Development & Verification

```bash
npm install
npm run check   # TypeScript strict check
npm run lint    # ESLint 9 across src and tests
npm run build   # Build all ESM + DTS bundles + styles.css via tsup
npm test        # Vitest unit & jsdom component tests
```
