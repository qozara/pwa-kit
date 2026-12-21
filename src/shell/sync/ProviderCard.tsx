import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type SlotClassNames } from '../types.js';
import { sanitizeExternalUrl } from '../utils/url.js';
import type { PwaSyncProviderCardItem } from './types.js';

export type ProviderCardClassNames = SlotClassNames<
  'root' | 'title' | 'description' | 'badge' | 'actionButton' | 'link'
>;

export interface ProviderCardProps {
  provider: PwaSyncProviderCardItem;
  onConnect: (providerId: string) => void;
  onReconnect?: (providerId: string) => void;
  onDisconnect?: (providerId: string) => void;
  isOnline?: boolean;
  labels?: Partial<
    Pick<
      PwaShellLabels['storage'],
      | 'connectButton'
      | 'reconnectButton'
      | 'disconnectButton'
      | 'connectedBadge'
      | 'disconnectedBadge'
    >
  >;
  classNames?: ProviderCardClassNames;
  testId?: string;
}

export function ProviderCard({
  provider,
  onConnect,
  onReconnect,
  onDisconnect,
  isOnline = true,
  labels,
  classNames,
  testId,
}: ProviderCardProps) {
  const copy = { ...PWA_SHELL_EN.storage, ...labels };
  const resolvedTestId = testId ?? `qzs-provider-card-${provider.id}`;
  const isActionDisabled = Boolean(provider.disabled) || !isOnline;

  return (
    <div
      data-testid={resolvedTestId}
      className={joinClassNames('qzs-provider-card', classNames?.root)}
    >
      <div className="qzs-row">
        <div>
          <strong className={classNames?.title} style={{ fontSize: '0.9rem' }}>
            {provider.name}
          </strong>
          {provider.description ? (
            <p className={joinClassNames('qzs-muted', classNames?.description)} style={{ margin: '0.15rem 0 0' }}>
              {provider.description}
            </p>
          ) : null}
          {provider.accountEmail ? (
            <p className="qzs-muted" style={{ margin: '0.15rem 0 0' }}>
              {provider.accountEmail}
            </p>
          ) : null}
        </div>
        <span
          className={joinClassNames(
            'qzs-badge',
            provider.isConnected
              ? provider.requiresReconnect
                ? 'qzs-badge-warning'
                : 'qzs-badge-success'
              : undefined,
            classNames?.badge,
          )}
        >
          {provider.isConnected ? copy.connectedBadge : copy.disconnectedBadge}
        </span>
      </div>

      {provider.remoteLinks && provider.remoteLinks.length > 0 ? (
        <div className="qzs-actions">
          {provider.remoteLinks.map((link) => {
            const safeUrl = sanitizeExternalUrl(link.url, ['https:', 'http:']);
            if (!safeUrl) return null;
            return (
              <a
                key={`${link.label}-${safeUrl}`}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={joinClassNames('qzs-link', classNames?.link)}
              >
                {link.label}
              </a>
            );
          })}
        </div>
      ) : null}

      <div className="qzs-actions">
        {!provider.isConnected ? (
          <button
            type="button"
            disabled={isActionDisabled}
            data-testid={`${resolvedTestId}-connect`}
            onClick={() => onConnect(provider.id)}
            className={joinClassNames('qzs-btn qzs-btn-primary qzs-btn-sm', classNames?.actionButton)}
          >
            {copy.connectButton}
          </button>
        ) : (
          <>
            {provider.requiresReconnect && onReconnect ? (
              <button
                type="button"
                disabled={isActionDisabled}
                data-testid={`${resolvedTestId}-reconnect`}
                onClick={() => onReconnect(provider.id)}
                className={joinClassNames('qzs-btn qzs-btn-primary qzs-btn-sm', classNames?.actionButton)}
              >
                {copy.reconnectButton}
              </button>
            ) : null}
            {onDisconnect ? (
              <button
                type="button"
                disabled={Boolean(provider.disabled)}
                data-testid={`${resolvedTestId}-disconnect`}
                onClick={() => onDisconnect(provider.id)}
                className={joinClassNames('qzs-btn qzs-btn-sm', classNames?.actionButton)}
              >
                {copy.disconnectButton}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
