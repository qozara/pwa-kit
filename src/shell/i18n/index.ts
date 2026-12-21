import { PWA_SHELL_EN, type PwaShellLabels } from './en.js';
import { PWA_SHELL_ES } from './es.js';

export { PWA_SHELL_EN, PWA_SHELL_ES, type PwaShellLabels };

export const PWA_SHELL_LOCALES: Record<'en' | 'es', PwaShellLabels> = {
  en: PWA_SHELL_EN,
  es: PWA_SHELL_ES,
};

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

function mergeSection<T extends object>(base: T, override?: DeepPartial<T>): T {
  if (!override) return base;
  const result = { ...base };
  for (const key of Object.keys(override) as Array<keyof T>) {
    const val = override[key];
    if (val === undefined) continue;
    const baseVal = base[key];
    if (
      val !== null &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      baseVal !== null &&
      typeof baseVal === 'object' &&
      !Array.isArray(baseVal)
    ) {
      result[key] = mergeSection(baseVal as object, val as DeepPartial<object>) as T[keyof T];
    } else {
      result[key] = val as T[keyof T];
    }
  }
  return result;
}

export function mergePwaShellLabels(
  base: PwaShellLabels,
  overrides?: DeepPartial<PwaShellLabels>,
): PwaShellLabels {
  return mergeSection(base, overrides);
}
