// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, renderHook, act, cleanup } from '@testing-library/react';
import { PWA_SHELL_ES } from '@qozara/pwa-kit/shell';
import {
  useOnlineHeartbeat,
  useSyncOrchestrator,
  SyncStatusBadge,
  SyncGlyph,
  SchemaRemediationModal,
  StorageConnectionSection,
  DatabaseRecoveryScreen,
} from '@qozara/pwa-kit/sync';

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('@qozara/pwa-shell/sync hooks', () => {
  it('tracks online/offline events and HEAD heartbeat probe', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });

    const { result } = renderHook(() =>
      useOnlineHeartbeat({ intervalMs: 0, probeUrl: '/health' }),
    );

    expect(result.current.isOnline).toBe(true);

    let ok = false;
    await act(async () => {
      ok = await result.current.checkNow();
    });
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/health?hb='),
      expect.objectContaining({ method: 'HEAD', cache: 'no-store' }),
    );

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current.isOnline).toBe(false);

    fetchMock.mockRejectedValueOnce(new Error('network down'));
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
    await act(async () => {
      ok = await result.current.checkNow();
    });
    expect(ok).toBe(false);
    expect(result.current.isOnline).toBe(false);
  });

  it('queues concurrent syncs into a single trailing run and triggers on reconnect', async () => {
    let resolveFirst!: () => void;
    const syncFn = vi
      .fn<() => Promise<void>>()
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValue(undefined);

    const { result, rerender } = renderHook(
      ({ isOnline }) =>
        useSyncOrchestrator({
          lockName: 'test_sync',
          syncFn,
          isOnline,
          pollIntervalMs: 0,
        }),
      { initialProps: { isOnline: true } },
    );

    let p1!: Promise<void>;
    let p2!: Promise<void>;
    act(() => {
      p1 = result.current.triggerSync();
      p2 = result.current.triggerSync();
    });

    expect(syncFn).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFirst();
      await Promise.all([p1, p2]);
    });

    expect(syncFn).toHaveBeenCalledTimes(2);
    expect(result.current.lastSyncedAt).not.toBeNull();

    // Offline -> Online triggers auto-sync
    rerender({ isOnline: false });
    rerender({ isOnline: true });
    await act(async () => {
      await Promise.resolve();
    });
    expect(syncFn).toHaveBeenCalledTimes(3);
  });
});

describe('@qozara/pwa-shell/sync UI components', () => {
  it('hides SyncStatusBadge when hideWhenLocal is true and opens inspector popover', () => {
    const { rerender } = render(
      <SyncStatusBadge state="local" isOnline={true} hideWhenLocal={true} />,
    );
    expect(screen.queryByTestId('qzs-sync-badge')).toBeNull();

    const onForceSync = vi.fn();
    const onReconnect = vi.fn();
    const onOpenStorageSettings = vi.fn();

    rerender(
      <SyncStatusBadge
        state="auth_failed"
        isOnline={true}
        providerName="Google Drive"
        accountEmail="ada@example.com"
        onForceSync={onForceSync}
        onReconnect={onReconnect}
        onOpenStorageSettings={onOpenStorageSettings}
      />,
    );

    const trigger = screen.getByTestId('qzs-sync-badge');
    fireEvent.click(trigger);

    expect(screen.getByTestId('qzs-sync-badge-inspector')).toBeTruthy();
    expect(screen.getByText('ada@example.com')).toBeTruthy();

    fireEvent.click(screen.getByTestId('qzs-sync-badge-inspector-reconnect'));
    expect(onReconnect).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('qzs-sync-badge-inspector-force-sync'));
    expect(onForceSync).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('qzs-sync-badge-inspector-storage-settings'));
    expect(onOpenStorageSettings).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('qzs-sync-badge-inspector')).toBeNull();
  });

  it('renders SchemaRemediationModal actions per status', () => {
    const onRepair = vi.fn();
    const onUpgrade = vi.fn();
    const onDismiss = vi.fn();

    const { rerender } = render(
      <SchemaRemediationModal
        status="corrupted"
        onRepair={onRepair}
        onUpgrade={onUpgrade}
        onDismiss={onDismiss}
      />,
    );

    fireEvent.click(screen.getByTestId('qzs-schema-remediation-modal-repair'));
    expect(onRepair).toHaveBeenCalledTimes(1);

    rerender(
      <SchemaRemediationModal
        status="upgrade_required"
        onRepair={onRepair}
        onUpgrade={onUpgrade}
        onDismiss={onDismiss}
      />,
    );
    fireEvent.click(screen.getByTestId('qzs-schema-remediation-modal-upgrade'));
    expect(onUpgrade).toHaveBeenCalledTimes(1);
  });

  it('renders StorageConnectionSection & ProviderCard with safe remote links', () => {
    const onConnect = vi.fn();
    const onDisconnect = vi.fn();
    const onResetLocal = vi.fn();

    render(
      <StorageConnectionSection
        providers={[
          {
            id: 'google-drive',
            name: 'Google Drive',
            isConnected: true,
            accountEmail: 'user@example.com',
            remoteLinks: [
              { label: 'Open Sheet', url: 'https://docs.google.com/spreadsheets/d/123' },
              { label: 'Bad Link', url: 'javascript:alert(1)' },
            ],
          },
          {
            id: 'mock',
            name: 'Mock Provider',
            isConnected: false,
          },
        ]}
        onConnectProvider={onConnect}
        onDisconnectProvider={onDisconnect}
        localItemSummary="42 tasks"
        onResetLocal={onResetLocal}
      />,
    );

    expect(screen.getByText('42 tasks')).toBeTruthy();
    expect(screen.getByText('Open Sheet')).toBeTruthy();
    expect(screen.queryByText('Bad Link')).toBeNull();

    fireEvent.click(screen.getByTestId('qzs-provider-card-mock-connect'));
    expect(onConnect).toHaveBeenCalledWith('mock');

    fireEvent.click(screen.getByTestId('qzs-provider-card-google-drive-disconnect'));
    expect(onDisconnect).toHaveBeenCalledWith('google-drive');

    fireEvent.click(screen.getByTestId('qzs-storage-section-reset-local'));
    expect(onResetLocal).toHaveBeenCalledTimes(1);
  });

  it('downloads JSON backup and resets local database in DatabaseRecoveryScreen', async () => {
    vi.useFakeTimers();
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const onReset = vi.fn().mockResolvedValue(undefined);

    render(
      <DatabaseRecoveryScreen
        errorMessage="Schema mismatch DB6"
        backupData={{ tasks: [{ id: '1' }] }}
        backupFilename="quodo/backup.json"
        onResetDatabase={onReset}
      />,
    );

    fireEvent.click(screen.getByTestId('qzs-db-recovery-download-backup'));
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock');
    vi.useRealTimers();

    fireEvent.click(screen.getByTestId('qzs-db-recovery-reset'));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('renders Spanish labels in SyncInspectorPopover & StorageConnectionSection without English leaks', () => {
    render(
      <div>
        <SyncStatusBadge
          state="synced"
          isOnline={true}
          labels={PWA_SHELL_ES.sync}
        />
        <StorageConnectionSection
          providers={[
            { id: 'google', name: 'Google Drive', isConnected: false },
          ]}
          onConnectProvider={vi.fn()}
          privacyUrl="https://qozara.org/legal/quodo/privacy.html"
          termsUrl="https://qozara.org/legal/quodo/tos.html"
          labels={PWA_SHELL_ES.storage}
        />
      </div>,
    );

    fireEvent.click(screen.getByTestId('qzs-sync-badge'));
    expect(screen.getByText('En línea')).toBeTruthy();
    expect(screen.queryByText('Online')).toBeNull();
    expect(screen.getByText('Política de privacidad')).toBeTruthy();
    expect(screen.getByText('Términos del servicio')).toBeTruthy();
  });

  it('handles HTTP 500 and hash URLs in useOnlineHeartbeat', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    vi.stubGlobal('fetch', fetchMock);
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });

    const { result } = renderHook(() =>
      useOnlineHeartbeat({ intervalMs: 0, probeUrl: '/app#home' }),
    );

    let ok = true;
    await act(async () => {
      ok = await result.current.checkNow();
    });
    expect(ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/^\/app\?hb=\d+#home$/),
      expect.objectContaining({ method: 'HEAD' }),
    );
  });

  it('handles Web Locks contention and sync errors via onError in useSyncOrchestrator', async () => {
    const requestCalls: Array<{ hasOptions: boolean }> = [];
    const mockLocks = {
      request: vi.fn(
        async (
          _name: string,
          optsOrCb: { ifAvailable?: boolean } | ((lock: unknown) => Promise<void>),
          maybeCb?: (lock: unknown) => Promise<void>,
        ) => {
          if (typeof optsOrCb === 'function') {
            requestCalls.push({ hasOptions: false });
            await optsOrCb({});
          } else {
            requestCalls.push({ hasOptions: true });
            await maybeCb?.(null);
          }
        },
      ),
    };
    Object.defineProperty(window.navigator, 'locks', {
      configurable: true,
      value: mockLocks,
    });

    const onError = vi.fn();
    const syncFn = vi.fn().mockRejectedValueOnce(new Error('sync boom'));
    const { result } = renderHook(() =>
      useSyncOrchestrator({
        lockName: 'lock_test',
        syncFn,
        pollIntervalMs: 0,
        onError,
      }),
    );

    await act(async () => {
      await result.current.triggerSync();
    });

    expect(requestCalls).toEqual([{ hasOptions: true }, { hasOptions: false }]);
    expect(syncFn).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
  });

  it('surfaces circular JSON and rejected reset errors in DatabaseRecoveryScreen', async () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    const onReset = vi.fn().mockRejectedValueOnce(new Error('reset failed'));

    render(
      <DatabaseRecoveryScreen
        backupData={circular}
        onResetDatabase={onReset}
      />,
    );

    fireEvent.click(screen.getByTestId('qzs-db-recovery-download-backup'));
    expect(screen.getByTestId('qzs-db-recovery-action-error')).toBeTruthy();

    fireEvent.click(screen.getByTestId('qzs-db-recovery-reset'));
    expect(await screen.findByText('reset failed')).toBeTruthy();
  });

  it('renders distinct visible SVG glyphs for every sync state', () => {
    const states = [
      { state: 'local' as const, glyph: 'local' },
      { state: 'idle' as const, glyph: 'synced' },
      { state: 'synced' as const, glyph: 'synced' },
      { state: 'syncing' as const, glyph: 'syncing' },
      { state: 'offline' as const, glyph: 'offline' },
      { state: 'waiting' as const, glyph: 'waiting' },
      { state: 'error' as const, glyph: 'error' },
      { state: 'auth_failed' as const, glyph: 'error' },
    ];

    for (const { state, glyph } of states) {
      const { container, unmount } = render(<SyncGlyph state={state} />);
      const svg = container.querySelector('svg');
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute('data-sync-glyph')).toBe(glyph);
      expect(svg?.getAttribute('width')).toBe('20');
      expect(svg?.getAttribute('height')).toBe('20');
      unmount();
    }
  });
});
