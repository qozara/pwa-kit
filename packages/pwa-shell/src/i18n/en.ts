export interface PwaShellLabels {
  common: {
    close: string;
    back: string;
    cancel: string;
    confirm: string;
    ok: string;
    save: string;
    saving: string;
    clear: string;
    reload: string;
    dismiss: string;
    offline: string;
    online: string;
    enabled: string;
    disabled: string;
  };
  appearance: {
    title: string;
    description: string;
    themeLabel: string;
    themeSystem: string;
    themeLight: string;
    themeDark: string;
    languageLabel: string;
    languageSystem: string;
    languageEn: string;
    languageEs: string;
  };
  identity: {
    localUserTitle: string;
    localModeBadge: string;
    cloudModeBadge: string;
    signIn: string;
    signOut: string;
  };
  about: {
    title: string;
    description: string;
    versionPrefix: string;
    supportLabel: string;
    privacyLabel: string;
    termsLabel: string;
    licenseLabel: string;
  };
  errorBoundary: {
    title: string;
    description: string;
    authTitle: string;
    authDescription: string;
    resetAuthButton: string;
    reloadButton: string;
  };
  onlineRequired: {
    title: string;
    description: string;
    okButton: string;
  };
  sync: {
    triggerAriaLabel: string;
    inspectorTitle: string;
    closeInspector: string;
    internetRowLabel: string;
    providerRowLabel: string;
    lastSyncRowLabel: string;
    connectedLabel: string;
    disconnectedLabel: string;
    onlineLabel: string;
    offlineLabel: string;
    neverSynced: string;
    justNow: string;
    minutesAgo: string;
    hoursAgo: string;
    forceSyncNow: string;
    syncing: string;
    reconnect: string;
    storageSettings: string;
    repairAction: string;
    upgradeAction: string;
    states: {
      idle: string;
      synced: string;
      syncing: string;
      waiting: string;
      error: string;
      auth_failed: string;
      offline: string;
      local: string;
    };
    subtitles: {
      idle: string;
      synced: string;
      syncing: string;
      waiting: string;
      error: string;
      auth_failed: string;
      offline: string;
      local: string;
    };
  };
  schemaRemediation: {
    corruptedTitle: string;
    corruptedDescription: string;
    upgradeTitle: string;
    upgradeDescription: string;
    unmanagedTitle: string;
    unmanagedDescription: string;
    foreignAppTitle: string;
    foreignAppDescription: string;
    repairButton: string;
    upgradeButton: string;
    dismissButton: string;
  };
  storage: {
    title: string;
    description: string;
    localSectionTitle: string;
    localResetButton: string;
    providersSectionTitle: string;
    connectButton: string;
    reconnectButton: string;
    disconnectButton: string;
    connectedBadge: string;
    disconnectedBadge: string;
    localFirstNote: string;
    limitedUseTitle: string;
    limitedUseBody: string;
    privacyLabel: string;
    termsLabel: string;
  };
  recovery: {
    title: string;
    description: string;
    downloadBackup: string;
    resetDatabase: string;
    resetting: string;
  };
  ai: {
    title: string;
    description: string;
    masterToggleLabel: string;
    masterToggleDesc: string;
    providerLabel: string;
    providers: {
      auto: string;
      cloud: string;
      byok: string;
      'local-browser': string;
      local: string;
      disabled: string;
    };
    googleCardTitle: string;
    googleCardConnected: string;
    googleCardDisconnected: string;
    cloudBadge: string;
    localBadge: string;
    googleSignIn: string;
    googleRefresh: string;
    googleSignOut: string;
    byokTitle: string;
    byokProviderLabel: string;
    byokKeyLabel: string;
    byokKeyPlaceholder: string;
    byokConfiguredHint: string;
    byokSaveButton: string;
    byokClearButton: string;
    ollamaTitle: string;
    localNetworkToggleLabel: string;
    ollamaUrlLabel: string;
    ollamaModelLabel: string;
    ollamaSaveButton: string;
    offlineNotice: string;
  };
}

export const PWA_SHELL_EN: PwaShellLabels = {
  common: {
    close: 'Close',
    back: 'Back',
    cancel: 'Cancel',
    confirm: 'Confirm',
    ok: 'OK',
    save: 'Save',
    saving: 'Saving…',
    clear: 'Clear',
    reload: 'Reload app',
    dismiss: 'Dismiss',
    offline: 'Offline',
    online: 'Online',
    enabled: 'Enabled',
    disabled: 'Disabled',
  },
  appearance: {
    title: 'Appearance & Language',
    description: 'Choose your theme mode and display language.',
    themeLabel: 'Theme',
    themeSystem: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    languageLabel: 'Language',
    languageSystem: 'System (Auto)',
    languageEn: 'English',
    languageEs: 'Español',
  },
  identity: {
    localUserTitle: 'Local Profile',
    localModeBadge: 'Local-first',
    cloudModeBadge: 'Cloud connected',
    signIn: 'Sign in',
    signOut: 'Sign out',
  },
  about: {
    title: 'About & Updates',
    description: 'App version, updates, support, and legal information.',
    versionPrefix: 'Version',
    supportLabel: 'Support',
    privacyLabel: 'Privacy Policy',
    termsLabel: 'Terms of Service',
    licenseLabel: 'License',
  },
  errorBoundary: {
    title: 'Something went wrong',
    description: 'An unexpected error occurred. Reload the app to continue.',
    authTitle: 'Session expired',
    authDescription: 'Your sign-in session needs to be refreshed. Reset your session to sign in again.',
    resetAuthButton: 'Reset session',
    reloadButton: 'Reload app',
  },
  onlineRequired: {
    title: 'Internet connection required',
    description: 'Reconnect to the internet to complete this action.',
    okButton: 'Got it',
  },
  sync: {
    triggerAriaLabel: 'Cloud sync status',
    inspectorTitle: 'Sync Status',
    closeInspector: 'Close sync status',
    internetRowLabel: 'Internet Connection',
    providerRowLabel: 'Cloud Provider',
    lastSyncRowLabel: 'Last Sync',
    connectedLabel: 'Connected',
    disconnectedLabel: 'Not connected',
    onlineLabel: 'Online',
    offlineLabel: 'Offline',
    neverSynced: 'Never synced',
    justNow: 'Just now',
    minutesAgo: '{{count}}m ago',
    hoursAgo: '{{count}}h ago',
    forceSyncNow: 'Force Sync Now',
    syncing: 'Syncing…',
    reconnect: 'Reconnect',
    storageSettings: 'Storage Settings',
    repairAction: 'Repair Sync',
    upgradeAction: 'Upgrade Storage',
    states: {
      idle: 'Up to date',
      synced: 'Synced',
      syncing: 'Syncing…',
      waiting: 'Pending sync',
      error: 'Sync issue',
      auth_failed: 'Reconnect needed',
      offline: 'Offline',
      local: 'Local-only',
    },
    subtitles: {
      idle: 'All local changes are backed up.',
      synced: 'All local changes are backed up.',
      syncing: 'Synchronizing with your cloud storage.',
      waiting: 'Changes will sync when ready.',
      error: 'Cloud sync reported an error.',
      auth_failed: 'Your cloud session expired.',
      offline: 'Changes are saved safely on this device.',
      local: 'Data is stored on this device only.',
    },
  },
  schemaRemediation: {
    corruptedTitle: 'Cloud storage needs repair',
    corruptedDescription: 'The remote storage structure looks corrupted. Attempt a safe repair before syncing again.',
    upgradeTitle: 'Storage upgrade required',
    upgradeDescription: 'A newer storage format is required to continue syncing with this version of the app.',
    unmanagedTitle: 'Unmanaged storage detected',
    unmanagedDescription: 'This cloud file is not managed by this app. Sync is paused to protect your data.',
    foreignAppTitle: 'Different app storage detected',
    foreignAppDescription: 'This cloud file belongs to another application. Sync is paused to prevent data loss.',
    repairButton: 'Repair now',
    upgradeButton: 'Upgrade now',
    dismissButton: 'Dismiss',
  },
  storage: {
    title: 'Storage & Sync',
    description: 'Manage local-first data and optional cloud synchronization.',
    localSectionTitle: 'Local Device Storage',
    localResetButton: 'Clear local database',
    providersSectionTitle: 'Cloud Providers',
    connectButton: 'Connect',
    reconnectButton: 'Reconnect',
    disconnectButton: 'Disconnect',
    connectedBadge: 'Connected',
    disconnectedBadge: 'Disconnected',
    localFirstNote: 'Your data always lives locally on this device first and works completely offline.',
    limitedUseTitle: 'Google API Limited Use Disclosure',
    limitedUseBody: 'This app only accesses files you explicitly create or connect for personal sync and does not share or sell your data.',
    privacyLabel: 'Privacy Policy',
    termsLabel: 'Terms of Service',
  },
  recovery: {
    title: 'Local database recovery',
    description: 'The local database could not be opened safely. Download a backup before resetting local storage.',
    downloadBackup: 'Download backup (JSON)',
    resetDatabase: 'Reset local database',
    resetting: 'Resetting…',
  },
  ai: {
    title: 'AI Intelligence',
    description: 'Configure your preferred AI provider and credentials.',
    masterToggleLabel: 'Enable AI features',
    masterToggleDesc: 'Allow optional AI assistance inside the app.',
    providerLabel: 'AI Provider',
    providers: {
      auto: 'Automatic (Recommended)',
      cloud: 'Qozara Cloud AI',
      byok: 'Bring Your Own Key (BYOK)',
      'local-browser': 'On-Device Browser AI',
      local: 'Local Network (Ollama)',
      disabled: 'Disabled',
    },
    googleCardTitle: 'Qozara Cloud AI Account',
    googleCardConnected: 'Signed in for AI requests (separate from storage sync).',
    googleCardDisconnected: 'Sign in with Google to use Qozara Cloud AI.',
    cloudBadge: 'Cloud connected',
    localBadge: 'Local-first',
    googleSignIn: 'Sign in with Google',
    googleRefresh: 'Refresh session',
    googleSignOut: 'Sign out',
    byokTitle: 'API Key Configuration',
    byokProviderLabel: 'Key Provider',
    byokKeyLabel: 'API Key',
    byokKeyPlaceholder: 'Paste your API key',
    byokConfiguredHint: 'An encrypted API key is saved on this device.',
    byokSaveButton: 'Save key',
    byokClearButton: 'Clear key',
    ollamaTitle: 'Local Model Server (Ollama)',
    localNetworkToggleLabel: 'Allow local network AI requests',
    ollamaUrlLabel: 'Endpoint URL',
    ollamaModelLabel: 'Model name',
    ollamaSaveButton: 'Save server settings',
    offlineNotice: 'You are offline. Cloud AI settings changes require an active connection.',
  },
};
