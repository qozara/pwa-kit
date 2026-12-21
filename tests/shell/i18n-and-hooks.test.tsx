// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  PWA_SHELL_EN,
  PWA_SHELL_ES,
  mergePwaShellLabels,
  useThemePreference,
  useLocalePreference,
  sanitizeExternalUrl,
} from '@qozara/pwa-kit/shell';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys.sort();
}

describe('@qozara/pwa-shell i18n & URL sanitizer', () => {
  it('maintains 100% key parity between EN and ES dictionaries', () => {
    const enKeys = collectKeys(PWA_SHELL_EN as unknown as Record<string, unknown>);
    const esKeys = collectKeys(PWA_SHELL_ES as unknown as Record<string, unknown>);
    expect(esKeys).toEqual(enKeys);
  });

  it('deep-merges partial label overrides without mutating base dictionary', () => {
    const merged = mergePwaShellLabels(PWA_SHELL_EN, {
      appearance: { title: 'Look & Feel' },
      sync: { states: { synced: 'Backed up' } },
    });
    expect(merged.appearance.title).toBe('Look & Feel');
    expect(merged.appearance.themeDark).toBe('Dark');
    expect(merged.sync.states.synced).toBe('Backed up');
    expect(PWA_SHELL_EN.appearance.title).toBe('Appearance & Language');
  });

  it('sanitizes external URLs and rejects unsafe schemes', () => {
    expect(sanitizeExternalUrl('https://qozara.org/legal/quodo/privacy.html')).toBe(
      'https://qozara.org/legal/quodo/privacy.html',
    );
    expect(sanitizeExternalUrl('mailto:support@qozara.org')).toBe('mailto:support@qozara.org');
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(sanitizeExternalUrl('not a url')).toBeUndefined();
  });
});

describe('useThemePreference', () => {
  let listeners: Array<() => void> = [];
  let matchesDark = false;

  beforeEach(() => {
    listeners = [];
    matchesDark = false;
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = '';
    document.querySelector('meta[name="theme-color"]')?.remove();

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        get matches() {
          return matchesDark;
        },
        media: '(prefers-color-scheme: dark)',
        addEventListener: (_event: string, cb: () => void) => listeners.push(cb),
        removeEventListener: (_event: string, cb: () => void) => {
          listeners = listeners.filter((l) => l !== cb);
        },
      })),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('applies light, dark, and system themes to DOM and updates theme-color meta', () => {
    const { result } = renderHook(() =>
      useThemePreference({
        storageKey: 'test_theme',
        defaultTheme: 'light',
        lightThemeColor: '#ffffff',
        darkThemeColor: '#020617',
      }),
    );

    expect(result.current.resolvedTheme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#ffffff',
    );

    act(() => {
      result.current.setTheme('dark');
    });

    expect(result.current.resolvedTheme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(window.localStorage.getItem('test_theme')).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#020617',
    );

    act(() => {
      result.current.setTheme('system');
    });
    expect(result.current.resolvedTheme).toBe('light');

    act(() => {
      matchesDark = true;
      for (const listener of listeners) listener();
    });
    expect(result.current.resolvedTheme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});

describe('useLocalePreference', () => {
  const originalLanguages = Object.getOwnPropertyDescriptor(window.navigator, 'languages');

  afterEach(() => {
    if (originalLanguages) {
      Object.defineProperty(window.navigator, 'languages', originalLanguages);
    }
  });

  it('resolves system locale and reacts to window languagechange', () => {
    Object.defineProperty(window.navigator, 'languages', {
      configurable: true,
      get: () => ['es-AR', 'en-US'],
    });

    const { result } = renderHook(() =>
      useLocalePreference({
        supportedLocales: ['en', 'es'] as const,
        defaultLocale: 'en',
        defaultPreference: 'system',
      }),
    );

    expect(result.current.resolvedLocale).toBe('es');

    act(() => {
      Object.defineProperty(window.navigator, 'languages', {
        configurable: true,
        get: () => ['fr-FR', 'en-GB'],
      });
      window.dispatchEvent(new Event('languagechange'));
    });

    expect(result.current.resolvedLocale).toBe('en');

    act(() => {
      result.current.setPreference('es');
    });
    expect(result.current.preference).toBe('es');
    expect(result.current.resolvedLocale).toBe('es');
  });
});
