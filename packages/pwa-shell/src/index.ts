export {
  type ThemeMode,
  type ResolvedTheme,
  type LocalePreference,
  type IconSlot,
  type SlotClassNames,
} from './types.js';

export { sanitizeExternalUrl } from './utils/url.js';

export {
  PWA_SHELL_EN,
  PWA_SHELL_ES,
  PWA_SHELL_LOCALES,
  mergePwaShellLabels,
  type PwaShellLabels,
  type DeepPartial,
} from './i18n/index.js';

export {
  resolveSystemTheme,
  resolveEffectiveTheme,
  applyThemeToDom,
  useThemePreference,
  type ApplyThemeOptions,
  type UseThemePreferenceOptions,
  type UseThemePreferenceResult,
} from './hooks/useThemePreference.js';

export {
  resolveSupportedLocale,
  useLocalePreference,
  type UseLocalePreferenceOptions,
  type UseLocalePreferenceResult,
} from './hooks/useLocalePreference.js';

export {
  SettingsShell,
  type SettingsShellVariant,
  type SettingsShellClassNames,
  type SettingsShellProps,
} from './components/SettingsShell.js';

export {
  SettingsSection,
  type SettingsSectionClassNames,
  type SettingsSectionProps,
} from './components/SettingsSection.js';

export {
  UserIdentityCard,
  type UserIdentityCardClassNames,
  type UserIdentityCardProps,
} from './components/UserIdentityCard.js';

export {
  AppearanceLanguageSection,
  type LanguageOption,
  type AppearanceLanguageSectionClassNames,
  type AppearanceLanguageSectionProps,
} from './components/AppearanceLanguageSection.js';

export {
  AboutUpdatesSection,
  type AboutUpdatesSectionClassNames,
  type AboutUpdatesSectionProps,
} from './components/AboutUpdatesSection.js';

export {
  PwaErrorBoundary,
  type PwaErrorBoundaryClassNames,
  type PwaErrorBoundaryProps,
} from './components/PwaErrorBoundary.js';

export {
  ConfirmDialogProvider,
  useConfirmDialog,
  type ConfirmDialogVariant,
  type ConfirmDialogOptions,
  type AlertDialogOptions,
  type ConfirmDialogContextValue,
  type ConfirmDialogClassNames,
  type ConfirmDialogProviderProps,
} from './components/ConfirmDialogProvider.js';

export {
  OnlineRequiredDialog,
  type OnlineRequiredDialogClassNames,
  type OnlineRequiredDialogProps,
} from './components/OnlineRequiredDialog.js';
