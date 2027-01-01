import * as Notifications from 'expo-notifications';
import { useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { createApi } from '@/api/client';
import { deviceDescription, pushAccount, pushConfigured, pushDestination, requestPushToken } from '@/lib/push';
import { useAuth, type Account } from '@/store/auth-store';
import { cacheKey, syncStore } from '@/sync/store';

// A push that arrives while the app is open is still shown, like any other.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** How long a finished registration is trusted before it is done again. */
const REGISTER_EVERY_MS = 24 * 60 * 60 * 1000;

/** The accounts the device was last registered with, and when. Empty after a failure or a new token. */
let registered: { key: string; at: number } | null = null;
/** A registration is under way; `again` asks for another one once it ends. */
let registering = false;
let again = false;
/** The device's own token as last reported, to tell a new token from the same one reported again. */
let deviceToken: string | null = null;

/**
 * Keeps this device registered for pushes with every signed-in account, and opens
 * the right account and screen when a push is tapped. Draws nothing.
 *
 * Each club has its own server. They all send to the same device token, and each
 * puts the account it was registered for in the push (`data.account`).
 */
export function PushManager() {
  const router = useRouter();
  const navigationReady = useRootNavigationState()?.key !== undefined;
  const { ready, accounts, account, api, switchAccount } = useAuth();
  /** Goes up when the device's token changes or the app comes back to the front. */
  const [attempt, setAttempt] = useState(0);

  const signedIn = accounts.filter((item) => item.token);
  // The account in use goes last: of two accounts on one server, the server keeps the last to register.
  const ordered = [...signedIn.filter((item) => item.id !== account?.id), ...signedIn.filter((item) => item.id === account?.id)];
  const registrationKey = ordered.map((item) => `${item.id}:${item.token}`).join('|');

  /**
   * Runs to the end once started: asking for the token makes the system report it, and the app can leave
   * and return to the front while permission is asked. Neither may cut a registration short.
   */
  const register = useEffectEvent(async () => {
    if (registering) {
      again = true;
      return;
    }
    // Coming back to the front does not repeat a registration that went through.
    if (registered?.key === registrationKey && Date.now() - registered.at < REGISTER_EVERY_MS) return;
    registering = true;
    const key = registrationKey;
    const targets = ordered;
    try {
      const token = await requestPushToken();
      if (!token) return;
      const device = deviceDescription();
      let complete = true;
      for (const item of targets) {
        try {
          await createApi(item.baseUrl, item.token!, () => {}).registerPush({ token, ...device, client_ref: item.id });
        } catch (error) {
          // Offline, or a server without push: tried again the next time the app comes to the front.
          console.warn('[push] could not register with', item.baseUrl, error instanceof Error ? error.message : error);
          complete = false;
        }
      }
      registered = complete ? { key, at: Date.now() } : null;
    } finally {
      registering = false;
      if (again) {
        again = false;
        setAttempt((value) => value + 1);
      }
    }
  });

  useEffect(() => {
    if (!ready || registrationKey === '' || !pushConfigured()) return;
    void register();
  }, [ready, registrationKey, attempt]);

  useEffect(() => {
    if (!pushConfigured()) return;
    const retry = () => setAttempt((value) => value + 1);
    // Fetching the token reports it here too; only a token that really changed starts a new registration.
    const tokens = Notifications.addPushTokenListener(({ data }) => {
      const changed = deviceToken !== null && deviceToken !== data;
      deviceToken = data;
      if (!changed) return;
      registered = null;
      retry();
    });
    const states = AppState.addEventListener('change', (state) => {
      if (state === 'active') retry();
    });
    return () => {
      tokens.remove();
      states.remove();
    };
  }, []);

  /** The bell of the account on screen follows a push that arrives while the app is open. */
  const refreshBell = useEffectEvent((data: Record<string, unknown>) => {
    const target = pushAccount(data);
    if (!account || !api || (target !== null && target !== account.id)) return;
    api.notifications().then(
      (fresh) => syncStore.putCache(cacheKey.notifications(account.id), fresh),
      () => {},
    );
  });

  /** A tapped push waiting for its account to be the one in use, then for its screen to open. */
  const tapped = useRef<{ accountId: string; data: Record<string, unknown>; wasSignedOut: boolean } | null>(null);
  const [taps, setTaps] = useState(0);

  /** Make the account a tapped push is for the one in use. Its screen opens once that has happened. */
  const open = useEffectEvent((data: Record<string, unknown>) => {
    const ref = pushAccount(data);
    // A push from an older server names no account: it is taken to be for the one in use.
    const target: Account | null = ref === null ? account : (signedIn.find((item) => item.id === ref) ?? null);
    // Signed out of that account since: the app just opens.
    if (!target) return;
    tapped.current = { accountId: target.id, data, wasSignedOut: account === null };
    if (target.id !== account?.id) switchAccount(target.id);
    setTaps((value) => value + 1);
  });

  const activeId = account?.id ?? null;
  const activeRole = account?.user.role ?? null;
  useEffect(() => {
    const waiting = tapped.current;
    if (!waiting || !navigationReady || activeRole === null || waiting.accountId !== activeId) return;
    tapped.current = null;
    // From the sign-in screen: put the app's first screen under the one being opened.
    if (waiting.wasSignedOut) router.replace('/');
    router.push(pushDestination(waiting.data, activeRole));
  }, [taps, activeId, activeRole, navigationReady, router]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const received = Notifications.addNotificationReceivedListener((notification) =>
      refreshBell(notification.request.content.data ?? {}),
    );
    return () => received.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || !ready || !navigationReady) return;
    // The tap that started the app, then the ones made while it runs.
    const first = Notifications.getLastNotificationResponse();
    let launch: ReturnType<typeof setTimeout> | null = null;
    if (first) {
      Notifications.clearLastNotificationResponse();
      launch = setTimeout(() => open(first.notification.request.content.data ?? {}), 0);
    }
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      Notifications.clearLastNotificationResponse();
      open(response.notification.request.content.data ?? {});
    });
    return () => {
      if (launch) clearTimeout(launch);
      subscription.remove();
    };
  }, [ready, navigationReady]);

  return null;
}
