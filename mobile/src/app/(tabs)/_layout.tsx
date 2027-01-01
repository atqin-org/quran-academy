import { Redirect, usePathname, useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { MIN_API_VERSION, OUTDATED_SERVER_MESSAGE, publicApi } from '@/api/client';
import { BottomNav } from '@/components/bottom-nav';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { StateView } from '@/components/ui/state-view';
import { useIsTablet } from '@/hooks/use-layout';
import { setAppUpdateServer } from '@/lib/app-update';
import { tabsFor } from '@/lib/roles';
import { useAuth } from '@/store/auth-store';

export default function TabsLayout() {
  const { ready, account, api, signOut, updateUser } = useAuth();
  const tablet = useIsTablet();
  const router = useRouter();
  const pathname = usePathname();

  // Each role opens on its own first tab. Only once per account: the sessions tab stays reachable.
  const opened = useRef<string | null>(null);
  const accountId = account?.id ?? null;
  const home = account ? tabsFor(account.user.role)[0].name : 'index';
  useEffect(() => {
    if (!accountId || opened.current === accountId) return;
    opened.current = accountId;
    if (home === 'payments' && pathname === '/') router.replace('/payments');
  }, [accountId, home, pathname, router]);

  // The name, role and profile picture can change on the website: fetch them once per launch.
  const refreshed = useRef<string | null>(null);
  useEffect(() => {
    if (!accountId || !api || refreshed.current === accountId) return;
    refreshed.current = accountId;
    api.me().then(updateUser, () => {
      // Offline: what was saved at sign-in stays.
    });
  }, [accountId, api, updateUser]);

  // An account saved before the club's server was updated, or one on a server that was
  // rolled back: say so instead of showing screens the server cannot fill.
  const baseUrl = account?.baseUrl ?? null;
  /** The server known to be too old; a different account starts unchecked. */
  const [outdatedUrl, setOutdatedUrl] = useState<string | null>(null);
  const outdated = baseUrl !== null && outdatedUrl === baseUrl;
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setAppUpdateServer(baseUrl);
  }, [baseUrl]);
  useEffect(() => {
    if (!baseUrl) return;
    let cancelled = false;
    publicApi.server(baseUrl).then(
      (info) => {
        if (!cancelled) setOutdatedUrl(info.api_version < MIN_API_VERSION ? baseUrl : null);
      },
      () => {
        // Offline or unreachable: the app keeps working from what it has saved.
      },
    );
    return () => {
      cancelled = true;
    };
  }, [baseUrl, attempt]);

  // Saved accounts are still being read from storage.
  if (!ready) return null;

  // Everything under the tabs needs a signed-in account, with a password of its own.
  if (!account) return <Redirect href="/sign-in" />;
  if (account.user.must_change_password) return <Redirect href="/change-password" />;

  if (outdated) {
    return (
      <Screen header={null}>
        <StateView
          icon="circleAlert"
          title="السيرفر يحتاج إلى تحديث"
          text={OUTDATED_SERVER_MESSAGE}
          action="إعادة المحاولة"
          onAction={() => setAttempt((count) => count + 1)}
          testID="server-outdated"
        />
        <View>
          <Button label="تسجيل الخروج" icon="logout" variant="ghost" onPress={() => void signOut()} testID="outdated-sign-out" />
        </View>
      </Screen>
    );
  }

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state, navigation }) =>
        tablet ? null : (
          <BottomNav
            role={account.user.role}
            active={state.routes[state.index].name}
            onSelect={(name) => navigation.navigate(name)}
          />
        )
      }>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="payments" />
      <Tabs.Screen name="students" />
      <Tabs.Screen name="stats" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
