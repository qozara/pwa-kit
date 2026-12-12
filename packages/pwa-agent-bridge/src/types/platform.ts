import type { AgentErrorCode } from './diagnostics.js';

export type AgentChannelId = 'apple_shortcuts' | 'gemini' | 'chatgpt_claude' | 'webmcp';

export type AgentPlatformKind =
  | 'ios-standalone'
  | 'ios-browser'
  | 'android-standalone'
  | 'android-browser'
  | 'macos'
  | 'desktop';

export interface AgentPlatformInfo {
  kind: AgentPlatformKind;
  isStandalone: boolean;
  isIos: boolean;
  isAndroid: boolean;
  isMacOs: boolean;
  supportsWebMcp: boolean;
  supportsClipboardRead: boolean;
  supportsClipboardWrite: boolean;
}

export interface IosShortcutPreset {
  id: string;
  title: string;
  url: string;
  description?: string;
  siriPhraseHint?: string;
  targetActions?: readonly string[];
}

export interface SanitizedIosShortcutPreset extends IosShortcutPreset {
  sanitizedUrl: string;
}

export type ClipboardImportResult =
  | { status: 'executed'; action: string; cmdId: string }
  | { status: 'deferred'; action: string; cmdId: string; reason?: string }
  | { status: 'replayed'; cmdId: string }
  | { status: 'empty' }
  | { status: 'permission_denied'; message: string }
  | { status: 'unavailable'; message: string }
  | {
      status: 'invalid';
      code: AgentErrorCode;
      message: string;
      targetAppId?: string;
      validationErrors?: readonly string[];
    };
