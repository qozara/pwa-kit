import type { ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

export type ResolvedTheme = 'light' | 'dark';

export type LocalePreference<T extends string = 'en' | 'es'> = 'system' | T;

export type IconSlot = ReactNode | (() => ReactNode);

export type SlotClassNames<K extends string> = Partial<Record<K, string>>;

export function renderIconSlot(slot: IconSlot | undefined, fallback?: ReactNode): ReactNode {
  if (typeof slot === 'function') {
    return slot();
  }
  return slot ?? fallback ?? null;
}

export function joinClassNames(...classes: Array<string | undefined | null | false>): string {
  return classes.filter(Boolean).join(' ');
}
