import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseSyncOrchestratorOptions {
  /** Unique Web Lock name (e.g., `'quodo_sync_lock'`). */
  lockName: string;
  /** Async function performing a single sync pass. */
  syncFn: () => Promise<void>;
  /** Whether sync automation (polling / focus / reconnect) is active. */
  enabled?: boolean;
  /** Current online state from `useOnlineHeartbeat` or `navigator.onLine`. */
  isOnline?: boolean;
  /** Optional polling interval in ms. Defaults to `60_000`. Set `0` to disable. */
  pollIntervalMs?: number;
  /** Minimum delay between visibility/focus-triggered syncs. Defaults to `2_000`. */
  focusThrottleMs?: number;
  /** Optional guard predicate (e.g., pause on sensitive routes). */
  canRun?: () => boolean;
  /** Optional error callback invoked when `syncFn` throws. */
  onError?: (error: unknown) => void;
}

export interface UseSyncOrchestratorResult {
  isSyncing: boolean;
  lastSyncedAt: number | null;
  triggerSync: () => Promise<void>;
}

interface NavigatorLocksLike {
  request<T>(
    name: string,
    optionsOrCallback: { ifAvailable?: boolean } | ((lock: unknown | null) => Promise<T>),
    callback?: (lock: unknown | null) => Promise<T>,
  ): Promise<T>;
}

export function useSyncOrchestrator({
  lockName,
  syncFn,
  enabled = true,
  isOnline = true,
  pollIntervalMs = 60_000,
  focusThrottleMs = 2_000,
  canRun,
  onError,
}: UseSyncOrchestratorOptions): UseSyncOrchestratorResult {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const inFlightPromiseRef = useRef<Promise<void> | null>(null);
  const pendingRef = useRef(false);
  const lastTriggerAtRef = useRef(0);
  const prevOnlineRef = useRef(isOnline);
  const syncFnRef = useRef(syncFn);
  const canRunRef = useRef(canRun);
  const onErrorRef = useRef(onError);
  const isMountedRef = useRef(true);

  useEffect(() => {
    syncFnRef.current = syncFn;
  }, [syncFn]);

  useEffect(() => {
    canRunRef.current = canRun;
  }, [canRun]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const executeWithTrailingQueue = useCallback(async () => {
    if (isMountedRef.current) {
      setIsSyncing(true);
    }

    try {
      do {
        pendingRef.current = false;
        if (canRunRef.current && !canRunRef.current()) {
          break;
        }
        lastTriggerAtRef.current = Date.now();
        await syncFnRef.current();
        if (isMountedRef.current) {
          setLastSyncedAt(Date.now());
        }
      } while (pendingRef.current && isMountedRef.current);
    } catch (error) {
      pendingRef.current = false;
      if (onErrorRef.current) {
        onErrorRef.current(error);
      } else {
        throw error;
      }
    } finally {
      if (isMountedRef.current) {
        setIsSyncing(false);
      }
    }
  }, []);

  const triggerSync = useCallback((): Promise<void> => {
    if (inFlightPromiseRef.current) {
      pendingRef.current = true;
      return inFlightPromiseRef.current;
    }

    const locksApi =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { locks?: NavigatorLocksLike }).locks
        : undefined;

    const runPromise = (async () => {
      if (locksApi && typeof locksApi.request === 'function') {
        await locksApi.request(lockName, { ifAvailable: true }, async (lock) => {
          if (!lock) {
            // Another tab currently holds the lock: wait for it to release and execute once.
            await locksApi.request(lockName, async () => {
              await executeWithTrailingQueue();
            });
            return;
          }
          await executeWithTrailingQueue();
        });
        return;
      }

      await executeWithTrailingQueue();
    })().finally(() => {
      if (inFlightPromiseRef.current === runPromise) {
        inFlightPromiseRef.current = null;
      }
    });

    inFlightPromiseRef.current = runPromise;
    return runPromise;
  }, [lockName, executeWithTrailingQueue]);

  const triggerSafe = useCallback(() => {
    void triggerSync().catch((error: unknown) => {
      onErrorRef.current?.(error);
    });
  }, [triggerSync]);

  // Offline -> Online auto-recovery trigger
  useEffect(() => {
    const wasOnline = prevOnlineRef.current;
    prevOnlineRef.current = isOnline;
    if (enabled && !wasOnline && isOnline) {
      triggerSafe();
    }
  }, [enabled, isOnline, triggerSafe]);

  // Periodic polling + visibilitychange / focus throttle
  useEffect(() => {
    if (!enabled || !isOnline || typeof window === 'undefined') {
      return;
    }

    const hasDocument = typeof document !== 'undefined';

    const handleResume = () => {
      if (hasDocument && document.visibilityState === 'hidden') {
        return;
      }
      if (Date.now() - lastTriggerAtRef.current < focusThrottleMs) {
        return;
      }
      triggerSafe();
    };

    window.addEventListener('focus', handleResume);
    if (hasDocument) {
      document.addEventListener('visibilitychange', handleResume);
    }

    let intervalId: ReturnType<typeof setInterval> | undefined;
    if (pollIntervalMs > 0) {
      intervalId = setInterval(() => {
        if (!hasDocument || document.visibilityState === 'visible') {
          triggerSafe();
        }
      }, pollIntervalMs);
    }

    return () => {
      window.removeEventListener('focus', handleResume);
      if (hasDocument) {
        document.removeEventListener('visibilitychange', handleResume);
      }
      if (intervalId !== undefined) {
        clearInterval(intervalId);
      }
    };
  }, [enabled, isOnline, pollIntervalMs, focusThrottleMs, triggerSafe]);

  return { isSyncing, lastSyncedAt, triggerSync };
}
