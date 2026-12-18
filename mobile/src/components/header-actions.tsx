import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ApiNotifications } from '@/api/types';
import { AccountSheet } from '@/components/sheets/account-sheet';
import { Avatar } from '@/components/ui/avatar';
import { IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { fullName, useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey } from '@/sync/store';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Signed-in staff member; opens the account switcher. */
export function AccountChip() {
  const theme = useTheme();
  const { account } = useAuth();
  const [open, setOpen] = useState(false);
  if (!account) return null;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.chip,
          { backgroundColor: pressed ? theme.subtle : theme.background, borderColor: theme.border },
        ]}
        accessibilityRole="button"
        accessibilityLabel="إدارة الحسابات"
        testID="account-chip">
        <Avatar name={fullName(account.user)} size="sm" tone="ink" />
        <Icon name="chevronDown" size={16} color={theme.fgMuted} />
      </Pressable>
      <AccountSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function NotificationBell() {
  const theme = useTheme();
  const router = useRouter();
  const { account, api } = useAuth();
  const { data } = useCached<ApiNotifications>(account && api ? cacheKey.notifications(account.id) : null, () =>
    api!.notifications(),
  );
  const unread = data?.meta.unread_count ?? 0;
  return (
    <View>
      <IconButton
        icon="bell"
        label={unread > 0 ? `الإشعارات، ${unread} غير مقروءة` : 'الإشعارات'}
        onPress={() => router.push('/notifications')}
        testID="notifications"
      />
      {unread > 0 ? (
        <View style={[styles.dot, { backgroundColor: theme.danger, borderColor: theme.background }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingStart: 4,
    paddingEnd: 10,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  dot: {
    position: 'absolute',
    top: 10,
    start: 11,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    pointerEvents: 'none',
  },
});
