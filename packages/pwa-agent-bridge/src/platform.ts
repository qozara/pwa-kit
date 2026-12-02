import type { AgentChannelId, AgentPlatformInfo, AgentPlatformKind } from './types.js';
import { isWebMcpSupported } from './webmcp.js';

export function detectAgentPlatform(): AgentPlatformInfo {
  if (typeof navigator === 'undefined') {
    return {
      kind: 'desktop',
      isStandalone: false,
      isIos: false,
      isAndroid: false,
      supportsWebMcp: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMac = !isIosDevice && /Macintosh|Mac OS X/i.test(ua);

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
  } else if (isMac) {
    kind = 'macos';
  }

  return {
    kind,
    isStandalone,
    isIos: isIosDevice,
    isAndroid,
    supportsWebMcp: isWebMcpSupported(),
  };
}

export function getOrderedAgentChannels(platform: AgentPlatformInfo): AgentChannelId[] {
  if (platform.isIos || platform.kind === 'macos') {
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
