import { PWA_SHELL_EN, type PwaShellLabels } from '../i18n/en.js';

export interface SyncTimestampProps {
  timestamp?: Date | number | string | null;
  locale?: string;
  labels?: Partial<Pick<PwaShellLabels['sync'], 'neverSynced' | 'justNow' | 'minutesAgo' | 'hoursAgo'>>;
  className?: string;
}

export function formatRelativeSyncTime(
  timestamp: Date | number | string | null | undefined,
  labels?: Partial<Pick<PwaShellLabels['sync'], 'neverSynced' | 'justNow' | 'minutesAgo' | 'hoursAgo'>>,
  locale?: string,
): string {
  const copy = {
    neverSynced: labels?.neverSynced ?? PWA_SHELL_EN.sync.neverSynced,
    justNow: labels?.justNow ?? PWA_SHELL_EN.sync.justNow,
    minutesAgo: labels?.minutesAgo ?? PWA_SHELL_EN.sync.minutesAgo,
    hoursAgo: labels?.hoursAgo ?? PWA_SHELL_EN.sync.hoursAgo,
  };

  if (timestamp === null || timestamp === undefined) {
    return copy.neverSynced;
  }

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  const timeMs = date.getTime();
  if (Number.isNaN(timeMs)) {
    return copy.neverSynced;
  }

  const diffMs = Math.max(0, Date.now() - timeMs);
  if (diffMs < 45_000) {
    return copy.justNow;
  }
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) {
    return copy.minutesAgo.replace('{{count}}', String(minutes));
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return copy.hoursAgo.replace('{{count}}', String(hours));
  }
  return date.toLocaleString(locale);
}

export function SyncTimestamp({ timestamp, locale, labels, className }: SyncTimestampProps) {
  return (
    <span className={className} data-testid="qzs-sync-timestamp">
      {formatRelativeSyncTime(timestamp, labels, locale)}
    </span>
  );
}
