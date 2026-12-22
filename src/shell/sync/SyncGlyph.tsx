import { joinClassNames } from '../types.js';
import type { PwaUxSyncState } from './types.js';

export interface SyncGlyphProps {
  state: PwaUxSyncState;
  size?: number;
  className?: string;
}

export function SyncGlyph({ state, size = 20, className }: SyncGlyphProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    style: { width: size, height: size, flexShrink: 0, display: 'block' },
    className: joinClassNames(state === 'syncing' && 'qzs-spin', className),
  };

  if (state === 'syncing') {
    return (
      <svg {...common} data-sync-glyph="syncing">
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
    );
  }

  if (state === 'offline') {
    return (
      <svg {...common} data-sync-glyph="offline">
        <path d="m2 2 20 20" />
        <path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193" />
        <path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07" />
      </svg>
    );
  }

  if (state === 'waiting') {
    return (
      <svg {...common} data-sync-glyph="waiting">
        <path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193" />
        <path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07" />
        <line x1="10" y1="12" x2="10" y2="16" />
        <line x1="14" y1="12" x2="14" y2="16" />
      </svg>
    );
  }

  if (state === 'error' || state === 'auth_failed') {
    return (
      <svg {...common} data-sync-glyph="error">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    );
  }

  if (state === 'local') {
    // HardDrive icon matching Quomida main
    return (
      <svg {...common} data-sync-glyph="local">
        <line x1="22" y1="12" x2="2" y2="12" />
        <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
        <line x1="6" y1="16" x2="6.01" y2="16" />
        <line x1="10" y1="16" x2="10.01" y2="16" />
      </svg>
    );
  }

  // CheckCircle2 icon for idle / synced
  return (
    <svg {...common} data-sync-glyph="synced">
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
