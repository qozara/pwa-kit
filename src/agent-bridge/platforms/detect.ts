import type { AgentChannelId, AgentPlatformInfo, AgentPlatformKind } from '../types/platform.js';
import { isWebMcpSupported } from './webmcp/webmcp-adapter.js';

export function detectAgentPlatform(): AgentPlatformInfo {
  if (typeof navigator === 'undefined') {
    return {
      kind: 'desktop',
      isStandalone: false,
      isIos: false,
      isAndroid: false,
      isMacOs: false,
      supportsWebMcp: false,
      supportsClipboardRead: false,
      supportsClipboardWrite: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) &&
      typeof navigator.maxTouchPoints === 'number' &&
      navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMacOs = !isIosDevice && /Macintosh|Mac OS X/i.test(ua);

  const navStandalone = Boolean((navigator as unknown as { standalone?: boolean }).standalone);
  const mediaStandalone =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    Boolean(window.matchMedia('(display-mode: standalone)').matches);
  const isStandalone = navStandalone || mediaStandalone;

  let kind: AgentPlatformKind = 'desktop';
  if (isIosDevice) {
    kind = isStandalone ? 'ios-standalone' : 'ios-browser';
  } else if (isAndroid) {
    kind = isStandalone ? 'android-standalone' : 'android-browser';
  } else if (isMacOs) {
    kind = 'macos';
  }

  return {
    kind,
    isStandalone,
    isIos: isIosDevice,
    isAndroid,
    isMacOs,
    supportsWebMcp: isWebMcpSupported(),
    supportsClipboardRead: typeof navigator.clipboard?.readText === 'function',
    supportsClipboardWrite: typeof navigator.clipboard?.writeText === 'function',
  };
}

export function getOrderedAgentChannels(platform: AgentPlatformInfo): AgentChannelId[] {
  if (platform.isIos || platform.isMacOs) {
    return ['apple_shortcuts', 'chatgpt_claude', 'gemini', 'webmcp'];
  }
  if (platform.isAndroid) {
    return ['gemini', 'chatgpt_claude', 'webmcp', 'apple_shortcuts'];
  }
  if (platform.supportsWebMcp) {
    return ['webmcp', 'chatgpt_claude', 'gemini', 'apple_shortcuts'];
  }
  return ['chatgpt_claude', 'gemini', 'webmcp', 'apple_shortcuts'];
}
