import type { AgentPlatformInfo } from '../../types/platform.js';

export interface AndroidCapabilities {
  isAndroidBrowser: boolean;
  isAndroidWebApk: boolean;
  shouldRecommendWebApkInstall: boolean;
}

export function getAndroidCapabilities(platform: AgentPlatformInfo): AndroidCapabilities {
  return {
    isAndroidBrowser: platform.kind === 'android-browser',
    isAndroidWebApk: platform.kind === 'android-standalone',
    shouldRecommendWebApkInstall: platform.kind === 'android-browser',
  };
}
