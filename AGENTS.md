# AGENTS.md — AI Coding Agent Guidelines (`@qozara/pwa-kit-monorepo`)

This document defines operational guidelines, reliability constraints, and verification commands for AI coding agents working on **`pwa-kit`**.

---

## Critical Repository Invariants (Do Not Break)

1. **iOS Standalone Home Screen Update Resilience**:
   - Preserve the dual-layer update lifecycle: out-of-band `/version.json` manifest emitted by `@qozara/pwa-vite` paired with `PwaUpdateManager` parallel checks and self-healing Workbox precache recovery in `@qozara/pwa-update`.
   - Never delete IndexedDB, `localStorage`, or user application caches during Service Worker recovery; timeouts and network errors must return `'timeout'` / `'error'` (never false `'up-to-date'`).

2. **Security-First & Zero-Vulnerability Policy**:
   - Run `npm audit --audit-level=high`, `gitleaks`, and `semgrep` (via `verify-gates.sh`) before committing or pushing.

3. **Test-Driven Development (`Red -> Green -> Refactor`)**:
   - Write failing Vitest tests in `packages/*/tests/` before modifying update state machines or Vite plugins; never skip or weaken assertions.

4. **GitFlow Branching & Zero Path Leakage**:
   - Never commit or push directly to `main`; use `feature/<name>`, `fix/<name>`, `refactor/<name>`, or `chore/<name>`.
   - Never leak absolute workstation paths (OS user home directories or `file:///`) into tracked files.

---

## Verification Command Registry

```bash
# Deterministic SDLC quality gates
~/.config/agent-harness/core/scripts/verify-gates.sh "$(pwd)"

# Typecheck, lint, tests, and build
npm run check
npm run lint
npm test
npm run build
```

---

## Key File Map

| System Component | File Path |
| :--- | :--- |
| Update State Machine & React Hooks (`@qozara/pwa-update`) | `packages/pwa-update/` |
| Vite Build Manifest Plugin (`@qozara/pwa-vite`) | `packages/pwa-vite/` |
| Package Manifest & Scripts | `package.json` |
