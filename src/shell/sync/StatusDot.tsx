import { joinClassNames } from '../types.js';
import type { PwaUxSyncState } from './types.js';

export interface StatusDotProps {
  state: PwaUxSyncState;
  className?: string;
  label?: string;
}

export function StatusDot({ state, className, label }: StatusDotProps) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-sync-state={state}
      className={joinClassNames('qzs-dot', `qzs-dot-${state}`, className)}
    />
  );
}
