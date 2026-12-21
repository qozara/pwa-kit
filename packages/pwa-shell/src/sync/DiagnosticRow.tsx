import type { ReactNode } from 'react';
import { joinClassNames } from '../types.js';
import { StatusDot } from './StatusDot.js';
import type { PwaUxSyncState } from './types.js';

export interface DiagnosticRowProps {
  state: PwaUxSyncState;
  label: string;
  detail?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function DiagnosticRow({ state, label, detail, action, className }: DiagnosticRowProps) {
  return (
    <div className={joinClassNames('qzs-diag-row', className)}>
      <div className="qzs-diag-left">
        <StatusDot state={state} />
        <div style={{ minWidth: 0 }}>
          <div className="qzs-diag-label">{label}</div>
          {detail ? <div className="qzs-diag-detail">{detail}</div> : null}
        </div>
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  );
}
