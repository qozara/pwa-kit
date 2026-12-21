import { useCallback, useEffect, useState } from 'react';
import type { LocalePreference } from '../types.js';

export function resolveSupportedLocale<T extends string>(
  preference: LocalePreference<T>,
  supportedLocales: readonly T[],
  fallbackLocale: T,
): T {
  if (preference !== 'system' && supportedLocales.includes(preference)) {
    return preference;
  }

  if (typeof navigator === 'undefined') {
    return fallbackLocale;
  }

  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];

  for (const tag of candidates) {
    const normalized = tag.toLowerCase();
    const exact = supportedLocales.find((loc) => loc.toLowerCase() === normalized);
    if (exact) return exact;

    const base = normalized.split('-')[0];
    const baseMatch = supportedLocales.find((loc) => loc.toLowerCase() === base);
    if (baseMatch) return baseMatch;
  }

  return fallbackLocale;
}

export interface UseLocalePreferenceOptions<T extends string> {
  supportedLocales: readonly T[];
  defaultLocale: T;
  /** Controlled preference (`'system'` or one of `supportedLocales`). */
  value?: LocalePreference<T>;
  /** Initial preference when uncontrolled. Defaults to `'system'`. */
  defaultPreference?: LocalePreference<T>;
  storageKey?: string;
  onChange?: (preference: LocalePreference<T>) => void;
}

export interface UseLocalePreferenceResult<T extends string> {
  preference: LocalePreference<T>;
  resolvedLocale: T;
  setPreference: (next: LocalePreference<T>) => void;
}

function readStoredLocale<T extends string>(
  storageKey: string | undefined,
  supportedLocales: readonly T[],
  fallback: LocalePreference<T>,
): LocalePreference<T> {
  if (!storageKey || typeof window === 'undefined') {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === 'system' || (raw && supportedLocales.includes(raw as T))) {
      return raw as LocalePreference<T>;
    }
  } catch {
    // Ignore storage access errors.
  }
  return fallback;
}

export function useLocalePreference<T extends string = 'en' | 'es'>(
  options: UseLocalePreferenceOptions<T>,
): UseLocalePreferenceResult<T> {
  const {
    supportedLocales,
    defaultLocale,
    value,
    defaultPreference = 'system',
    storageKey,
    onChange,
  } = options;

  const [internalPref, setInternalPref] = useState<LocalePreference<T>>(
    () => value ?? readStoredLocale(storageKey, supportedLocales, defaultPreference),
  );
  const preference = value ?? internalPref;

  const [resolvedLocale, setResolvedLocale] = useState<T>(() =>
    resolveSupportedLocale(preference, supportedLocales, defaultLocale),
  );

  const supportedKey = supportedLocales.join('\0');

  useEffect(() => {
    setResolvedLocale(resolveSupportedLocale(preference, supportedLocales, defaultLocale));

    if (preference !== 'system' || typeof window === 'undefined') {
      return;
    }

    const handleLanguageChange = () => {
      setResolvedLocale(resolveSupportedLocale('system', supportedLocales, defaultLocale));
    };

    window.addEventListener('languagechange', handleLanguageChange);
    return () => window.removeEventListener('languagechange', handleLanguageChange);
  }, [preference, supportedKey, defaultLocale]);

  const setPreference = useCallback(
    (next: LocalePreference<T>) => {
      if (value === undefined) {
        setInternalPref(next);
      }
      if (storageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(storageKey, next);
        } catch {
          // Ignore storage access errors.
        }
      }
      onChange?.(next);
    },
    [value, storageKey, onChange],
  );

  return { preference, resolvedLocale, setPreference };
}
