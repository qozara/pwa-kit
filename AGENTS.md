# AGENTS.md — AI Coding Agent Guidelines (`@qozara/pwa-kit`)

This document defines operational guidelines, reliability constraints, and verification commands for AI coding agents working on **`@qozara/pwa-kit`**.

---

## Critical Repository Invariants (Do Not Break)

1. **Single-Package Subpath Exports (`@qozara/pwa-kit`)**:
   - All modules ship from one npm package (`@qozara/pwa-kit`) via tree-shaken subpath exports: `.`, `./vite`, `./update`, `./agent-bridge`, `./shell`, `./sync`, `./ai`, and `./styles.css`.
   - Keep Node-only build helpers isolated inside `src/vite/` and never import `src/vite/` from `src/index.ts` or any browser entry.

2. **iOS Standalone Home Screen Update Resilience**:
   - Preserve the dual-layer update lifecycle: out-of-band `/version.json` manifest emitted by `@qozara/pwa-kit/vite` paired with `PwaUpdateManager` parallel checks and self-healing Workbox precache recovery in `@qozara/pwa-kit/update`.
   - Never delete IndexedDB, `localStorage`, or user application caches during Service Worker recovery; timeouts and network errors must return `'timeout'` / `'error'` (never false `'up-to-date'`).

3. **Theme-Agnostic Styling Contract**:
   - `src/shell/` ships semantic `--qozara-*` CSS custom properties in `src/shell/styles.css` (copied to `dist/styles.css`) with zero Tailwind utility or Radix/shadcn coupling.

4. **Security-First & Zero-Vulnerability Policy**:
   - Run `npm audit --audit-level=high` before committing or pushing. If optional maintainer SDLC tooling (`gitleaks`, `semgrep`, or `verify-gates.sh`) is installed, run it as well.

5. **Test-Driven Development (`Red -> Green -> Refactor`)**:
   - Write failing Vitest tests in `tests/<module>/` before modifying behavior; never skip or weaken assertions.

6. **GitFlow Branching & Zero Path Leakage**:
   - Never commit or push directly to `main`; use `feature/<name>`, `fix/<name>`, `refactor/<name>`, or `chore/<name>`.
   - Never leak absolute workstation paths (OS user home directories or `file:///`) into tracked files.

---

## Verification Command Registry

```bash
# Standard baseline verification (required for all contributors)
npm run check
npm run lint
npm test
npm run build
npm audit --audit-level=high

# Optional maintainer SDLC quality gates (if qozara/agent-harness is installed)
# ~/.config/agent-harness/core/scripts/verify-gates.sh "$(pwd)"
```

---

## Key File Map

| System Component | File Path |
| :--- | :--- |
| Root Barrel (`@qozara/pwa-kit`) | `src/index.ts` |
| Vite Build Manifest & Share Target Helpers (`./vite`) | `src/vite/` |
| Update State Machine & React Hooks (`./update`) | `src/update/` |
| External AI Agent Bridge (`./agent-bridge`) | `src/agent-bridge/` |
| Shared Shell, Hooks, Dialogs & ErrorBoundary (`./shell`) | `src/shell/` |
| Sync Status, Popover, Storage & Recovery UI (`./sync`) | `src/shell/sync/` |
| AI Intelligence Settings Section (`./ai`) | `src/shell/ai/` |
| Semantic CSS Custom-Property Stylesheet (`./styles.css`) | `src/shell/styles.css` |
| Test Suites | `tests/{vite,update,agent-bridge,shell}/` |
| Package Manifest & Exports | `package.json` |

---

## Infrastructure (`qozara/infra`)

- This repository is a pure npm library package with **no** `qozara/infra` stack, Cloudflare DNS, Vercel project, or R2 resources.
- If a hosted docs site, demo app, or custom domain is ever added, onboard it declaratively via a new isolated stack under `qozara/infra/stacks/<name>/` (reusing `modules/qozara-app`).
