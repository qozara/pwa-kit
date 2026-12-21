import React from 'react';
import type { AgentBridgeLabels } from '../../../types/i18n.js';
import type { AgentPlatformInfo } from '../../../types/platform.js';
import type { AgentActionDescriptor } from '../../../types/protocol.js';

export interface WebMcpPanelProps {
  labels: AgentBridgeLabels;
  platform: AgentPlatformInfo;
  actions: readonly AgentActionDescriptor[];
  footerSlot?: React.ReactNode;
}

export function WebMcpPanel({ labels, platform, actions, footerSlot }: WebMcpPanelProps) {
  return (
    <div className="space-y-2 text-xs">
      {platform.supportsWebMcp ? (
        <div className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/20 px-2.5 py-1 font-semibold text-emerald-800 dark:text-emerald-400">
          ✓ {labels.webmcp.activeBadge}
        </div>
      ) : (
        <p className="opacity-80">{labels.webmcp.inactiveHint}</p>
      )}
      <div>
        <div className="mb-1 font-semibold">{labels.webmcp.registeredActionsLabel}:</div>
        <ul className="list-inside list-disc space-y-0.5 opacity-85">
          {actions.map((a) => (
            <li key={a.name}>
              <code>{a.name}</code> — {a.title}
            </li>
          ))}
        </ul>
      </div>
      {footerSlot}
    </div>
  );
}
