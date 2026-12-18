import { useCallback, useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';

import { ApiError } from '@/api/client';

import { syncStore, type SyncState } from './store';

/** The whole sync state; re-renders on every change. Prefer the narrower hooks below. */
export function useSyncState(): SyncState {
  return useSyncExternalStore(syncStore.subscribe, syncStore.getState, syncStore.getState);
}

type Cached<T> = {
  /** The last version the server returned, possibly from a previous launch. */
  data: T | null;
  /** When `data` was fetched (epoch ms). */
  updatedAt: number | null;
  /** True while a fetch is in flight. */
  loading: boolean;
  /** Set when the last fetch failed and there is nothing cached to fall back on, or the server refused. */
  error: string | null;
  /** The last fetch could not reach the server; `data` is from the cache. */
  offline: boolean;
  reload: () => void;
};

/**
 * Cache-first data loading. Returns what is stored on the device at once,
 * fetches a fresh copy in the background, and keeps showing the stored copy
 * when the server cannot be reached. Fetches again once the connection is back
 * and the queued changes have been sent. A `null` key loads nothing.
 */
export function useCached<T>(key: string | null, load: () => Promise<T>): Cached<T> {
  const entry = useSyncExternalStore(
    syncStore.subscribe,
    () => (key === null ? undefined : syncStore.getState().cache[key]),
    () => undefined,
  );
  const refreshes = useSyncExternalStore(
    syncStore.subscribe,
    () => syncStore.getState().refreshes,
    () => 0,
  );
  const [settled, setSettled] = useState<{ key: string | null; run: string; error: string | null; offline: boolean }>({
    key: null,
    run: '',
    error: null,
    offline: false,
  });
  const [tick, setTick] = useState(0);
  /** Identifies one fetch: a manual reload or a reconnection starts a new one. */
  const runId = `${tick}:${refreshes}`;
  const run = useEffectEvent(load);
  const reload = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    run()
      .then((data) => {
        syncStore.putCache(key, data);
        syncStore.setOnline(true);
        if (!cancelled) setSettled({ key, run: runId, error: null, offline: false });
      })
      .catch((error: unknown) => {
        const unreachable = error instanceof ApiError && error.status === 0;
        if (unreachable) syncStore.setOnline(false);
        if (cancelled) return;
        const message = error instanceof ApiError ? error.message : 'حدث خطأ غير متوقع';
        setSettled({ key, run: runId, error: message, offline: unreachable });
      });
    return () => {
      cancelled = true;
    };
  }, [key, runId]);

  const done = settled.key === key && settled.run === runId;
  const data = (entry?.data ?? null) as T | null;
  // With a stored copy on screen, being offline is not an error: the banner says so.
  const error = done && !(settled.offline && data !== null) ? settled.error : null;

  return {
    data,
    updatedAt: entry?.at ?? null,
    loading: key !== null && !done,
    error,
    offline: done && settled.offline,
    reload,
  };
}
