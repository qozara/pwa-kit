import { useCallback, useEffect, useState } from 'react';
import type { ResolvedTheme, ThemeMode } from '../types.js';

export interface ApplyThemeOptions {
  lightThemeColor?: string;
  darkThemeColor?: string;
}

export function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveEffectiveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'light' || mode === 'dark') {
    return mode;
  }
  return resolveSystemTheme();
}

export function applyThemeToDom(mode: ThemeMode, options?: ApplyThemeOptions): ResolvedTheme {
  const resolved = resolveEffectiveTheme(mode);
  if (typeof document === 'undefined') {
    return resolved;
  }

  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;

  const themeColor = resolved === 'dark' ? options?.darkThemeColor : options?.lightThemeColor;
  if (themeColor) {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', themeColor);
  }

  return resolved;
}

export interface UseThemePreferenceOptions extends ApplyThemeOptions {
  /** Controlled theme mode (e.g., backed by RxDB user settings). */
  value?: ThemeMode;
  /** Initial mode when uncontrolled. Defaults to `'system'`. */
  defaultTheme?: ThemeMode;
  /** Optional `localStorage` key for persisting uncontrolled theme mode. */
  storageKey?: string;
  /** Callback invoked when `setTheme` is called. */
  onChange?: (mode: ThemeMode) => void;
}

export interface UseThemePreferenceResult {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (mode: ThemeMode) => void;
}

function readStoredTheme(storageKey: string | undefined, fallback: ThemeMode): ThemeMode {
  if (!storageKey || typeof window === 'undefined') {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in private/sandboxed browsing contexts.
  }
  return fallback;
}

export function useThemePreference(
  options: UseThemePreferenceOptions = {},
): UseThemePreferenceResult {
  const {
    value,
    defaultTheme = 'system',
    storageKey,
    lightThemeColor,
    darkThemeColor,
    onChange,
  } = options;

  const [internalTheme, setInternalTheme] = useState<ThemeMode>(() =>
    value ?? readStoredTheme(storageKey, defaultTheme),
  );
  const theme = value ?? internalTheme;

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveEffectiveTheme(theme),
  );

  useEffect(() => {
    const next = applyThemeToDom(theme, { lightThemeColor, darkThemeColor });
    setResolvedTheme(next);

    if (theme !== 'system' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      setResolvedTheme(applyThemeToDom('system', { lightThemeColor, darkThemeColor }));
    };

    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [theme, lightThemeColor, darkThemeColor]);

  const setTheme = useCallback(
    (nextMode: ThemeMode) => {
      if (value === undefined) {
        setInternalTheme(nextMode);
      }
      if (storageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(storageKey, nextMode);
        } catch {
          // Ignore storage quota/access errors.
        }
      }
      onChange?.(nextMode);
    },
    [value, storageKey, onChange],
  );

  return { theme, resolvedTheme, setTheme };
}
