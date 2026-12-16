import type { AgentDiagnosticsCollector } from '../../diagnostics/logger.js';
import type { AgentPlatformInfo } from '../../types/platform.js';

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

export interface InspectIosShortcutResult {
  validUrl: string | null;
  rejectedReason?: 'unsupported_protocol' | 'malformed_url';
  protocol?: string;
}

export function inspectIosShortcutUrl(rawUrl?: string): InspectIosShortcutResult {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { validUrl: null };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { validUrl: null };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'shortcuts:') {
      return { validUrl: parsed.toString() };
    }
    return {
      validUrl: null,
      rejectedReason: 'unsupported_protocol',
      protocol: parsed.protocol,
    };
  } catch {
    return {
      validUrl: null,
      rejectedReason: 'malformed_url',
    };
  }
}

export function sanitizeIosShortcutUrl(
  rawUrl?: string,
  diagnostics?: AgentDiagnosticsCollector
): string | null {
  const inspected = inspectIosShortcutUrl(rawUrl);
  if (inspected.validUrl) {
    return inspected.validUrl;
  }
  if (inspected.rejectedReason === 'unsupported_protocol') {
    diagnostics?.emit({
      level: 'warn',
      code: 'UNSAFE_SHORTCUT_URL',
      message: `Blocked unsupported iOS shortcut URL protocol "${inspected.protocol}"`,
      details: { protocol: inspected.protocol ?? '' },
    });
  } else if (inspected.rejectedReason === 'malformed_url') {
    diagnostics?.emit({
      level: 'warn',
      code: 'UNSAFE_SHORTCUT_URL',
      message: 'Blocked malformed iOS shortcut URL',
    });
  }
  return null;
}
