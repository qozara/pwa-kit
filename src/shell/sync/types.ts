export type PwaUxSyncState =
  | 'idle'
  | 'synced'
  | 'syncing'
  | 'waiting'
  | 'error'
  | 'auth_failed'
  | 'offline'
  | 'local';

export type PwaSchemaErrorStatus =
  | 'corrupted'
  | 'upgrade_required'
  | 'unmanaged'
  | 'foreign_app';

export interface PwaRemoteLink {
  label: string;
  url: string;
}

export interface PwaSyncProviderCardItem {
  id: string;
  name: string;
  description?: string;
  isConnected: boolean;
  requiresReconnect?: boolean;
  accountEmail?: string | null;
  remoteLinks?: readonly PwaRemoteLink[];
  disabled?: boolean;
}
