import * as Network from 'expo-network';
import { useEffect, useEffectEvent, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { ApiError, publicApi } from '@/api/client';
import { useAuth } from '@/store/auth-store';

import { syncStore } from './store';

/** How often to check for the server again while it is unreachable or changes are waiting. */
const RETRY_INTERVAL = 10_000;

/**
 * Keeps the offline queue moving: loads it at start-up, tells the store which
 * account to send for, and retries whenever the network comes back, the app
 * returns to the foreground, or a timer fires. Renders nothing until the
 * stored data has been read, so screens never flash empty.
 */
export function SyncManager({ children }: { children: ReactNode }) {
  const { account, api } = useAuth();
  const hydrated = useSyncExternalStore(
    syncStore.subscribe,
    () => syncStore.getState().hydrated,
    () => false,
  );

  useEffect(() => {
    void syncStore.hydrate();
  }, []);

  const accountId = account?.id ?? null;
  const token = account?.token ?? null;
  const bindSender = useEffectEvent(() => {
    syncStore.setSender(account && api ? { accountId: account.id, api } : null);
    syncStore.requestFlush();
  });
  useEffect(() => {
    bindSender();
    return () => syncStore.setSender(null);
  }, [accountId, token, hydrated]);

  /** Ask the server whether it is reachable; a queue flush follows if it is. */
  const probe = useEffectEvent(async () => {
    if (!account) return;
    const { online, outbox } = syncStore.getState();
    if (online) {
      if (outbox.length > 0) syncStore.requestFlush();
      return;
    }
    try {
      await publicApi.server(account.baseUrl);
      syncStore.setOnline(true);
    } catch (error) {
      // Any answer at all, even an error page, means the server is reachable again.
      if (error instanceof ApiError && error.status !== 0) syncStore.setOnline(true);
    }
  });

  useEffect(() => {
    let active = true;
    Network.getNetworkStateAsync()
      .then((network) => {
        if (active && network.isConnected === false) syncStore.setOnline(false);
      })
      .catch(() => {});
    // `isInternetReachable` is ignored on purpose: the server may be on a local network.
    const network = Network.addNetworkStateListener((event) => {
      if (event.isConnected === false) syncStore.setOnline(false);
      else void probe();
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') void probe();
    });
    const timer = setInterval(() => void probe(), RETRY_INTERVAL);
    return () => {
      active = false;
      network.remove();
      appState.remove();
      clearInterval(timer);
    };
  }, []);

  return hydrated ? children : null;
}
