import type { ReactNode } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type IconSlot, type SlotClassNames } from '../types.js';
import { sanitizeExternalUrl } from '../utils/url.js';
import { SettingsSection } from './SettingsSection.js';

export type AboutUpdatesSectionClassNames = SlotClassNames<'root' | 'versionRow' | 'linksRow' | 'link'>;

export interface AboutUpdatesSectionProps {
  appName: string;
  appId: string;
  version?: string;
  /** Optional slot for `<VersionCheckControl />` from `@qozara/pwa-kit/update`. */
  updateControl?: ReactNode;
  supportEmail?: string;
  legalBaseUrl?: string;
  privacyUrl?: string;
  termsUrl?: string;
  licenseUrl?: string;
  extraContent?: ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  icon?: IconSlot;
  labels?: Partial<PwaShellLabels['about']>;
  classNames?: AboutUpdatesSectionClassNames;
  testId?: string;
}

export function AboutUpdatesSection({
  appName,
  appId,
  version,
  updateControl,
  supportEmail,
  legalBaseUrl = 'https://qozara.org',
  privacyUrl,
  termsUrl,
  licenseUrl,
  extraContent,
  collapsible = false,
  defaultOpen = true,
  icon,
  labels,
  classNames,
  testId = 'qzs-about-section',
}: AboutUpdatesSectionProps) {
  const copy = { ...PWA_SHELL_EN.about, ...labels };
  const normalizedBase = legalBaseUrl.replace(/\/+$/, '');
  const trimmedAppId = appId.trim();
  const hasValidAppId =
    trimmedAppId.length > 0 && trimmedAppId !== '.' && trimmedAppId !== '..' && !trimmedAppId.includes('/');
  const safeAppId = hasValidAppId ? encodeURIComponent(trimmedAppId) : '';

  const safePrivacy = sanitizeExternalUrl(
    privacyUrl ?? (safeAppId ? `${normalizedBase}/legal/${safeAppId}/privacy.html` : undefined),
    ['https:', 'http:'],
  );
  const safeTerms = sanitizeExternalUrl(
    termsUrl ?? (safeAppId ? `${normalizedBase}/legal/${safeAppId}/tos.html` : undefined),
    ['https:', 'http:'],
  );
  const safeLicense = sanitizeExternalUrl(licenseUrl, ['https:', 'http:']);
  const trimmedSupport = supportEmail?.trim() ?? '';
  const safeSupport =
    /^[^\s?&#<>@]+@[^\s?&#<>@]+\.[^\s?&#<>@]+$/.test(trimmedSupport)
      ? sanitizeExternalUrl(`mailto:${trimmedSupport}`, ['mailto:'])
      : undefined;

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
      <div className={joinClassNames('qzs-row', classNames?.versionRow)}>
        <div>
          <strong style={{ fontSize: '0.9rem' }}>{appName}</strong>
          {version ? (
            <p className="qzs-muted" style={{ margin: '0.15rem 0 0' }}>
              {copy.versionPrefix} {version}
            </p>
          ) : null}
        </div>
      </div>

      {updateControl}

      <nav
        aria-label={copy.title}
        className={joinClassNames('qzs-actions', classNames?.linksRow)}
      >
        {safePrivacy ? (
          <a
            href={safePrivacy}
            target="_blank"
            rel="noopener noreferrer"
            className={joinClassNames('qzs-link', classNames?.link)}
          >
            {copy.privacyLabel}
          </a>
        ) : null}
        {safeTerms ? (
          <a
            href={safeTerms}
            target="_blank"
            rel="noopener noreferrer"
            className={joinClassNames('qzs-link', classNames?.link)}
          >
            {copy.termsLabel}
          </a>
        ) : null}
        {safeLicense ? (
          <a
            href={safeLicense}
            target="_blank"
            rel="noopener noreferrer"
            className={joinClassNames('qzs-link', classNames?.link)}
          >
            {copy.licenseLabel}
          </a>
        ) : null}
        {safeSupport ? (
          <a href={safeSupport} className={joinClassNames('qzs-link', classNames?.link)}>
            {copy.supportLabel}
          </a>
        ) : null}
      </nav>

      {extraContent}
    </SettingsSection>
  );
}
