import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseOnlineHeartbeatOptions {
  /** Probe interval in milliseconds. Defaults to `30_000`. Set `0` to disable polling. */
  intervalMs?: number;
  /** URL to issue a `HEAD` probe against. Defaults to `'/'`. */
  probeUrl?: string;
  /** Timeout for each probe in milliseconds. Defaults to `5_000`. */
  timeoutMs?: number;
  /** Enable heartbeat probing. Defaults to `true`. */
  enabled?: boolean;
}

export interface UseOnlineHeartbeatResult {
  isOnline: boolean;
  checkNow: () => Promise<boolean>;
}

function getInitialOnlineState(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true;
  }
  return navigator.onLine;
}

function appendHeartbeatParam(rawUrl: string): string {
  const hashIndex = rawUrl.indexOf('#');
  const base = hashIndex >= 0 ? rawUrl.slice(0, hashIndex) : rawUrl;
  const hash = hashIndex >= 0 ? rawUrl.slice(hashIndex) : '';
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}hb=${Date.now()}${hash}`;
}

export function useOnlineHeartbeat(
  options: UseOnlineHeartbeatOptions = {},
): UseOnlineHeartbeatResult {
  const {
    intervalMs = 30_000,
    probeUrl = '/',
    timeoutMs = 5_000,
    enabled = true,
  } = options;

  const [isOnline, setIsOnline] = useState<boolean>(getInitialOnlineState);
  const requestIdRef = useRef(0);
  const activeControllerRef = useRef<AbortController | null>(null);
  const activeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const abortActiveProbe = useCallback(() => {
    if (activeTimerRef.current !== null) {
      clearTimeout(activeTimerRef.current);
      activeTimerRef.current = null;
    }
    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
      activeControllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
      abortActiveProbe();
    };
  }, [abortActiveProbe]);

  const checkNow = useCallback(async (): Promise<boolean> => {
    abortActiveProbe();
    const requestId = ++requestIdRef.current;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (mountedRef.current) {
        setIsOnline(false);
      }
      return false;
    }
    if (typeof fetch !== 'function') {
      if (mountedRef.current) {
        setIsOnline(true);
      }
      return true;
    }

    const controller = new AbortController();
    activeControllerRef.current = controller;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    activeTimerRef.current = timer;

    try {
      const response = await fetch(appendHeartbeatParam(probeUrl), {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });
      const reachable = typeof response?.status === 'number' ? response.status < 500 : true;
      if (mountedRef.current && requestId === requestIdRef.current) {
        setIsOnline(reachable);
      }
      return reachable;
    } catch {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setIsOnline(false);
      }
      return false;
    } finally {
      if (requestId === requestIdRef.current) {
        clearTimeout(timer);
        activeTimerRef.current = null;
        activeControllerRef.current = null;
      }
    }
  }, [abortActiveProbe, probeUrl, timeoutMs]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleOnline = () => {
      if (mountedRef.current) {
        setIsOnline(true);
      }
      if (enabled) {
        void checkNow();
      }
    };
    const handleOffline = () => {
      requestIdRef.current += 1;
      abortActiveProbe();
      if (mountedRef.current) {
        setIsOnline(false);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    let intervalId: ReturnType<typeof setInterval> | undefined;
    if (enabled && intervalMs > 0) {
      intervalId = setInterval(() => {
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          void checkNow();
        }
      }, intervalMs);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (intervalId !== undefined) {
        clearInterval(intervalId);
      }
    };
  }, [enabled, intervalMs, checkNow, abortActiveProbe]);

  return { isOnline, checkNow };
}
