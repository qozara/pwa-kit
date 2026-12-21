import type { ReactNode } from 'react';
import { SettingsSection } from '../components/SettingsSection.js';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type IconSlot, type SlotClassNames } from '../types.js';
import { sanitizeExternalUrl } from '../utils/url.js';
import { ProviderCard, type ProviderCardClassNames } from './ProviderCard.js';
import type { PwaSyncProviderCardItem } from './types.js';

export type StorageConnectionSectionClassNames = SlotClassNames<'root' | 'note' | 'disclosure'> & {
  providerCard?: ProviderCardClassNames;
};

export interface StorageConnectionSectionProps {
  providers: readonly PwaSyncProviderCardItem[];
  onConnectProvider: (providerId: string) => void;
  onReconnectProvider?: (providerId: string) => void;
  onDisconnectProvider?: (providerId: string) => void;
  localItemSummary?: ReactNode;
  onResetLocal?: () => void;
  isOnline?: boolean;
  showLimitedUseDisclosure?: boolean;
  privacyUrl?: string;
  termsUrl?: string;
  extraContent?: ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  icon?: IconSlot;
  labels?: Partial<PwaShellLabels['storage']>;
  classNames?: StorageConnectionSectionClassNames;
  testId?: string;
}

export function StorageConnectionSection({
  providers,
  onConnectProvider,
  onReconnectProvider,
  onDisconnectProvider,
  localItemSummary,
  onResetLocal,
  isOnline = true,
  showLimitedUseDisclosure = true,
  privacyUrl,
  termsUrl,
  extraContent,
  collapsible = false,
  defaultOpen = true,
  icon,
  labels,
  classNames,
  testId = 'qzs-storage-section',
}: StorageConnectionSectionProps) {
  const copy = { ...PWA_SHELL_EN.storage, ...labels };
  const safePrivacy = sanitizeExternalUrl(privacyUrl, ['https:', 'http:']);
  const safeTerms = sanitizeExternalUrl(termsUrl, ['https:', 'http:']);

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
      {localItemSummary || onResetLocal ? (
        <div className="qzs-provider-card">
          <div className="qzs-row">
            <div>
              <strong style={{ fontSize: '0.875rem' }}>{copy.localSectionTitle}</strong>
              {localItemSummary ? (
                <div className="qzs-muted" style={{ marginTop: '0.15rem' }}>
                  {localItemSummary}
                </div>
              ) : null}
            </div>
            {onResetLocal ? (
              <button
                type="button"
                data-testid={`${testId}-reset-local`}
                onClick={onResetLocal}
                className="qzs-btn qzs-btn-danger qzs-btn-sm"
              >
                {copy.localResetButton}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="qzs-stack">
        <span className="qzs-label" style={{ marginBottom: 0 }}>
          {copy.providersSectionTitle}
        </span>
        {providers.map((provider) => (
          <ProviderCard
            key={provider.id}
            provider={provider}
            isOnline={isOnline}
            onConnect={onConnectProvider}
            onReconnect={onReconnectProvider}
            onDisconnect={onDisconnectProvider}
            labels={copy}
            classNames={classNames?.providerCard}
          />
        ))}
      </div>

      <p className={joinClassNames('qzs-muted', classNames?.note)} style={{ margin: 0 }}>
        {copy.localFirstNote}
      </p>

      {showLimitedUseDisclosure ? (
        <div className={joinClassNames('qzs-provider-card', classNames?.disclosure)}>
          <strong style={{ fontSize: '0.8125rem' }}>{copy.limitedUseTitle}</strong>
          <p className="qzs-muted" style={{ margin: 0 }}>
            {copy.limitedUseBody}
          </p>
          {safePrivacy || safeTerms ? (
            <div className="qzs-actions">
              {safePrivacy ? (
                <a href={safePrivacy} target="_blank" rel="noopener noreferrer" className="qzs-link">
                  {copy.privacyLabel}
                </a>
              ) : null}
              {safeTerms ? (
                <a href={safeTerms} target="_blank" rel="noopener noreferrer" className="qzs-link">
                  {copy.termsLabel}
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {extraContent}
    </SettingsSection>
  );
}
