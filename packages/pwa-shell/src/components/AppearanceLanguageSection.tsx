import { useId, useRef } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import {
  joinClassNames,
  type IconSlot,
  type LocalePreference,
  type SlotClassNames,
  type ThemeMode,
} from '../types.js';
import { SettingsSection } from './SettingsSection.js';

export interface LanguageOption<T extends string = 'en' | 'es'> {
  value: LocalePreference<T>;
  label: string;
}

export type AppearanceLanguageSectionClassNames = SlotClassNames<
  'root' | 'segmented' | 'segmentedItem' | 'select'
>;

export interface AppearanceLanguageSectionProps<T extends string = 'en' | 'es'> {
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  locale: LocalePreference<T>;
  onLocaleChange: (locale: LocalePreference<T>) => void;
  languageOptions?: readonly LanguageOption<T>[];
  collapsible?: boolean;
  defaultOpen?: boolean;
  icon?: IconSlot;
  labels?: Partial<PwaShellLabels['appearance']>;
  classNames?: AppearanceLanguageSectionClassNames;
  testId?: string;
}

const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark'];

export function AppearanceLanguageSection<T extends string = 'en' | 'es'>({
  theme,
  onThemeChange,
  locale,
  onLocaleChange,
  languageOptions,
  collapsible = false,
  defaultOpen = true,
  icon,
  labels,
  classNames,
  testId = 'qzs-appearance-section',
}: AppearanceLanguageSectionProps<T>) {
  const copy = { ...PWA_SHELL_EN.appearance, ...labels };
  const localeSelectId = useId();
  const themeLabelId = useId();
  const radioRefs = useRef<Partial<Record<ThemeMode, HTMLButtonElement | null>>>({});

  const handleRadioKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % THEME_MODES.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + THEME_MODES.length) % THEME_MODES.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = THEME_MODES.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextMode = THEME_MODES[nextIndex];
    onThemeChange(nextMode);
    radioRefs.current[nextMode]?.focus();
  };

  const resolvedLanguageOptions: readonly LanguageOption<string>[] =
    languageOptions ?? [
      { value: 'system', label: copy.languageSystem },
      { value: 'en', label: copy.languageEn },
      { value: 'es', label: copy.languageEs },
    ];

  const themeLabels: Record<ThemeMode, string> = {
    system: copy.themeSystem,
    light: copy.themeLight,
    dark: copy.themeDark,
  };

  return (
    <SettingsSection
      title={copy.title}
      description={copy.description}
      icon={icon}
      collapsible={collapsible}
      defaultOpen={defaultOpen}
      testId={testId}
      classNames={{ root: classNames?.root }}
    >
      <div className="qzs-field">
        <span id={themeLabelId} className="qzs-label">
          {copy.themeLabel}
        </span>
        <div
          role="radiogroup"
          aria-labelledby={themeLabelId}
          className={joinClassNames('qzs-segmented', classNames?.segmented)}
        >
          {THEME_MODES.map((mode, index) => (
            <button
              key={mode}
              ref={(el) => {
                radioRefs.current[mode] = el;
              }}
              type="button"
              role="radio"
              aria-checked={theme === mode}
              tabIndex={theme === mode ? 0 : -1}
              data-testid={`${testId}-theme-${mode}`}
              onClick={() => onThemeChange(mode)}
              onKeyDown={(event) => handleRadioKeyDown(event, index)}
              className={joinClassNames('qzs-segmented-item', classNames?.segmentedItem)}
            >
              {themeLabels[mode]}
            </button>
          ))}
        </div>
      </div>

      <div className="qzs-field">
        <label htmlFor={localeSelectId} className="qzs-label">
          {copy.languageLabel}
        </label>
        <select
          id={localeSelectId}
          value={locale}
          data-testid={`${testId}-locale`}
          onChange={(event) => onLocaleChange(event.target.value as LocalePreference<T>)}
          className={joinClassNames('qzs-select', classNames?.select)}
        >
          {resolvedLanguageOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </SettingsSection>
  );
}
