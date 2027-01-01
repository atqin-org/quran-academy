import { usePathname, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hostOf } from '@/api/client';
import { AccountSheet } from '@/components/sheets/account-sheet';
import { AtharLogo } from '@/components/ui/athar-logo';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/txt';
import { APP_VERSION, clubLabel } from '@/lib/account';
import { useAppUpdate } from '@/lib/app-update';
import { ROLE_LABEL } from '@/lib/labels';
import { tabsFor, type TabName } from '@/lib/roles';
import { fullName, type Account } from '@/store/auth-store';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const HREF: Record<TabName, Href> = {
  index: '/',
  payments: '/payments',
  students: '/students',
  stats: '/stats',
  settings: '/settings',
};

/** The section a pushed screen belongs to. */
function sectionOf(pathname: string): TabName | null {
  if (pathname === '/' || /^\/(session|record|all-sessions|program)/.test(pathname)) return 'index';
  if (/^\/(payments|balance)/.test(pathname)) return 'payments';
  if (/^\/(students|student|student-form)/.test(pathname)) return 'students';
  if (pathname.startsWith('/stats')) return 'stats';
  if (/^\/(settings|change-password|notification-settings)/.test(pathname)) return 'settings';
  return null;
}

/** Navigation on a tablet: always on the right, on every signed-in screen. */
export function Sidebar({ account }: { account: Account }) {
  const theme = useTheme();
  const update = useAppUpdate();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const active = sectionOf(usePathname());
  const [accounts, setAccounts] = useState(false);
  const name = fullName(account.user);

  const open = (href: Href) => {
    if (router.canDismiss()) router.dismissTo(href);
    else router.navigate(href);
  };

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.subtle,
          borderEndColor: theme.border,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
        },
      ]}>
      <View style={styles.brand}>
        <AtharLogo height={40} color={theme.foreground} />
        <Txt variant="bodySm" color={theme.fgMuted} numberOfLines={1} style={styles.fill}>
          نظام النوادي القرآنية
        </Txt>
      </View>

      <Pressable
        onPress={() => setAccounts(true)}
        style={[styles.account, { backgroundColor: theme.background, borderColor: theme.border }]}
        accessibilityRole="button"
        accessibilityLabel="إدارة الحسابات"
        testID="account-chip">
        <UserAvatar user={account.user} />
        <View style={styles.fill}>
          <Txt weight={600} numberOfLines={1}>
            {name}
          </Txt>
          <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
            {`${ROLE_LABEL[account.user.role]} · ${hostOf(account.baseUrl)}`}
          </Txt>
        </View>
        <Icon name="chevronLeft" size={16} color={theme.fgSubtle} />
      </Pressable>

      <View style={styles.items}>
        {tabsFor(account.user.role).map((tab) => {
          const focused = tab.name === active;
          return (
            <Pressable
              key={tab.name}
              onPress={() => open(HREF[tab.name])}
              style={({ pressed }) => [
                styles.item,
                focused
                  ? { backgroundColor: theme.background, borderColor: theme.border }
                  : pressed && { backgroundColor: theme.subtleStrong },
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              testID={`tab-${tab.name}`}>
              <Icon name={tab.icon} size={20} color={focused ? theme.foreground : theme.fgMuted} />
              <Txt weight={focused ? 600 : 400} color={focused ? theme.foreground : theme.fgSecondary}>
                {tab.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      <View>
        <Txt variant="bodySm" weight={500} numberOfLines={1}>
          {clubLabel(account)}
        </Txt>
        <Txt variant="bodyXs" color={theme.fgMuted}>
          {update.release ? `الإصدار ${APP_VERSION} · يتوفر ${update.release.version}` : `الإصدار ${APP_VERSION}`}
        </Txt>
      </View>

      <AccountSheet visible={accounts} onClose={() => setAccounts(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    width: 264,
    gap: 20,
    paddingHorizontal: 16,
    borderEndWidth: 1,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  fill: {
    flex: 1,
  },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  items: {
    flex: 1,
    gap: 4,
  },
  item: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
  },
});
