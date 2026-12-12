import React from 'react';
import type { AgentBridgeLabels } from '../../../types/i18n.js';

export interface ChatAssistantsPanelProps {
  labels: AgentBridgeLabels;
  footerSlot?: React.ReactNode;
}

export function ChatAssistantsPanel({ labels, footerSlot }: ChatAssistantsPanelProps) {
  return (
    <div className="space-y-3 text-xs">
      <div className="space-y-1 opacity-90">
        <div className="font-semibold">{labels.chat.howItWorksTitle}</div>
        <p>{labels.chat.step1}</p>
        <p>{labels.chat.step2}</p>
      </div>
      {footerSlot}
    </div>
  );
}
