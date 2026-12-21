import type { ReactNode } from 'react';
import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';
import { joinClassNames, type SlotClassNames } from '../types.js';
import { sanitizeExternalUrl } from '../utils/url.js';

export type UserIdentityCardClassNames = SlotClassNames<
  'root' | 'avatar' | 'name' | 'email' | 'badge' | 'actionButton'
>;

export interface UserIdentityCardProps {
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  isConnected?: boolean;
  syncBadge?: ReactNode;
  onSignIn?: () => void;
  onSignOut?: () => void;
  disabled?: boolean;
  labels?: Partial<PwaShellLabels['identity']>;
  classNames?: UserIdentityCardClassNames;
  testId?: string;
}

export function UserIdentityCard({
  name,
  email,
  avatarUrl,
  isConnected = Boolean(email),
  syncBadge,
  onSignIn,
  onSignOut,
  disabled = false,
  labels,
  classNames,
  testId = 'qzs-user-identity-card',
}: UserIdentityCardProps) {
  const copy = { ...PWA_SHELL_EN.identity, ...labels };
  const safeAvatarUrl = sanitizeExternalUrl(avatarUrl, ['https:', 'http:']);
  const displayName = name?.trim() || copy.localUserTitle;
  const parts = displayName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : displayName.slice(0, 2).toUpperCase();

  return (
    <div
      data-testid={testId}
      className={joinClassNames('qzs-card qzs-identity', classNames?.root)}
    >
      <div className="qzs-identity-main">
        {safeAvatarUrl ? (
          <img
            src={safeAvatarUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            className={joinClassNames('qzs-avatar', classNames?.avatar)}
          />
        ) : (
          <span aria-hidden="true" className={joinClassNames('qzs-avatar', classNames?.avatar)}>
            {initials}
          </span>
        )}
        <div style={{ minWidth: 0 }}>
          <p className={joinClassNames('qzs-identity-name', classNames?.name)}>{displayName}</p>
          {email ? (
            <p className={joinClassNames('qzs-identity-email', classNames?.email)}>{email}</p>
          ) : null}
          <div className="qzs-identity-meta">
            <span
              className={joinClassNames(
                'qzs-badge',
                isConnected ? 'qzs-badge-success' : 'qzs-badge-accent',
                classNames?.badge,
              )}
            >
              {isConnected ? copy.cloudModeBadge : copy.localModeBadge}
            </span>
            {syncBadge}
          </div>
        </div>
      </div>

      <div className="qzs-actions">
        {isConnected && onSignOut ? (
          <button
            type="button"
            disabled={disabled}
            onClick={onSignOut}
            data-testid={`${testId}-signout`}
            className={joinClassNames('qzs-btn qzs-btn-sm', classNames?.actionButton)}
          >
            {copy.signOut}
          </button>
        ) : null}
        {!isConnected && onSignIn ? (
          <button
            type="button"
            disabled={disabled}
            onClick={onSignIn}
            data-testid={`${testId}-signin`}
            className={joinClassNames('qzs-btn qzs-btn-primary qzs-btn-sm', classNames?.actionButton)}
          >
            {copy.signIn}
          </button>
        ) : null}
      </div>
    </div>
  );
}
