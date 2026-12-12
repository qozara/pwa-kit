import type { AgentDiagnosticsCollector } from '../../diagnostics/logger.js';
import type {
  AgentPlatformInfo,
  IosShortcutPreset,
  SanitizedIosShortcutPreset,
} from '../../types/platform.js';

export interface IosCapabilities {
  isIosBrowser: boolean;
  isIosStandalone: boolean;
  shouldRecommendHomeScreenInstall: boolean;
  supportsShortcutDeepLinks: boolean;
}

export function getIosCapabilities(platform: AgentPlatformInfo): IosCapabilities {
  return {
    isIosBrowser: platform.kind === 'ios-browser',
    isIosStandalone: platform.kind === 'ios-standalone',
    shouldRecommendHomeScreenInstall: platform.kind === 'ios-browser',
    supportsShortcutDeepLinks: platform.isIos || platform.isMacOs,
  };
}

export function sanitizeIosShortcutUrl(
  rawUrl?: string,
  diagnostics?: AgentDiagnosticsCollector
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'shortcuts:') {
      return parsed.toString();
    }
    diagnostics?.emit({
      level: 'warn',
      code: 'UNSAFE_SHORTCUT_URL',
      message: `Blocked unsupported iOS shortcut URL protocol "${parsed.protocol}"`,
      details: { protocol: parsed.protocol },
    });
    return null;
  } catch (err) {
    diagnostics?.emit({
      level: 'warn',
      code: 'UNSAFE_SHORTCUT_URL',
      message: 'Blocked malformed iOS shortcut URL',
      cause: err,
    });
    return null;
  }
}

export interface SanitizeShortcutsOutcome {
  valid: SanitizedIosShortcutPreset[];
  rejected: Array<{ id: string; reason: string; protocol?: string }>;
}

export function partitionIosShortcuts(
  presets?: readonly IosShortcutPreset[]
): SanitizeShortcutsOutcome {
  if (!presets || presets.length === 0) {
    return { valid: [], rejected: [] };
  }
  const valid: SanitizedIosShortcutPreset[] = [];
  const rejected: Array<{ id: string; reason: string; protocol?: string }> = [];

  for (const preset of presets) {
    const rawUrl = preset.url;
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
      rejected.push({ id: preset.id, reason: 'empty_url' });
      continue;
    }
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'shortcuts:') {
        valid.push({ ...preset, sanitizedUrl: parsed.toString() });
      } else {
        rejected.push({ id: preset.id, reason: 'unsupported_protocol', protocol: parsed.protocol });
      }
    } catch {
      rejected.push({ id: preset.id, reason: 'malformed_url' });
    }
  }
  return { valid, rejected };
}

export function sanitizeIosShortcuts(
  presets?: readonly IosShortcutPreset[],
  diagnostics?: AgentDiagnosticsCollector
): SanitizedIosShortcutPreset[] {
  if (!presets || presets.length === 0) return [];
  const result: SanitizedIosShortcutPreset[] = [];
  for (const preset of presets) {
    const sanitizedUrl = sanitizeIosShortcutUrl(preset.url, diagnostics);
    if (sanitizedUrl) {
      result.push({ ...preset, sanitizedUrl });
    }
  }
  return result;
}
