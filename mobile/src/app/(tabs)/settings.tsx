import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiNotificationPreference, NotificationType, UserRole } from '@/api/types';
import { Screen, TabHeader } from '@/components/screen';
import { AccountRow, AccountSheet } from '@/components/sheets/account-sheet';
import { ConfirmSheet } from '@/components/sheets/confirm-sheet';
import { Button } from '@/components/ui/button';
import { Group, GroupRow } from '@/components/ui/card';
import { Segmented } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { SwitchMark } from '@/components/ui/switch';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { APP_VERSION, clubLabel } from '@/lib/account';
import { setAutoScroll, useAutoScroll } from '@/lib/auto-scroll';
import { counted } from '@/lib/labels';
import { fullName, useAuth } from '@/store/auth-store';
import { useCached, useSyncState } from '@/sync/hooks';
import { cacheKey, syncStore } from '@/sync/store';
import { useThemePreference, type ThemePreference } from '@/theme/theme-preference';
import { useTheme } from '@/theme/use-theme';

type Toggle = { type: NotificationType; title: string; caption: string };

const SESSION_TOGGLES: Toggle[] = [
  { type: 'session_starting_soon', title: 'تنبيه قبل الحصص', caption: 'قبل 30 دقيقة من بداية الحصة' },
  { type: 'session_attendance_reminder', title: 'تذكير تسجيل الحضور', caption: 'عند بداية كل حصة' },
];
const PAYMENT_TOGGLE: Toggle = { type: 'payment_overdue', title: 'دفع متأخر', caption: 'حين يصبح رصيد طالب سالبًا' };

const APPEARANCE: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'فاتح' },
  { value: 'dark', label: 'داكن' },
  { value: 'system', label: 'تلقائي' },
];

const togglesFor = (role: UserRole) => (role === 'teacher' ? SESSION_TOGGLES : [PAYMENT_TOGGLE, ...SESSION_TOGGLES]);

/** Settings tab: account, notification preferences and sign-out. */
export default function SettingsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const tablet = useIsTablet();
  const { preference, setPreference } = useThemePreference();
  const autoScroll = useAutoScroll();
  const { account, api, signOut } = useAuth();
  const sync = useSyncState();
  const [accounts, setAccounts] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Toggles flipped but not yet confirmed by the server. */
  const [flipped, setFlipped] = useState<Partial<Record<NotificationType, boolean>>>({});

  const accountId = account && api ? account.id : null;
  const preferencesKey = accountId && cacheKey.preferences(accountId);
  const preferences = useCached<ApiNotificationPreference[]>(preferencesKey, () => api!.notificationPreferences());

  if (!account || !api || !preferencesKey) return null;

  const unsent = sync.outbox.filter((item) => item.accountId === account.id).length;

  const setPush = async (type: NotificationType, push: boolean) => {
    setError(null);
    setFlipped((current) => ({ ...current, [type]: push }));
    try {
      syncStore.putCache(preferencesKey, await api.updateNotificationPreference(type, push));
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 0
          ? 'تغيير الإشعارات يحتاج إلى اتصال بالإنترنت'
          : failure instanceof ApiError
            ? failure.message
            : 'تعذّر حفظ الإعداد',
      );
    } finally {
      setFlipped((current) => ({ ...current, [type]: undefined }));
    }
  };

  const profile = (
    <View testID="profile">
      <AccountRow account={account} onPress={() => setAccounts(true)} testID="profile-name" />
    </View>
  );

  const notifications = (
    <Section title="الإشعارات">
      <Group>
        {togglesFor(account.user.role).map((toggle) => {
          const preference = preferences.data?.find((item) => item.type === toggle.type);
          const value = flipped[toggle.type] ?? preference?.push ?? false;
          return (
            <Pressable
              key={toggle.type}
              onPress={() => setPush(toggle.type, !value)}
              disabled={!preference}
              style={({ pressed }) => [
                styles.toggle,
                pressed && { backgroundColor: theme.subtle },
                !preference && styles.dimmed,
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: value, disabled: !preference }}
              accessibilityLabel={toggle.title}
              testID={`toggle-${toggle.type}`}>
              <Icon name="bell" size={20} color={theme.fgSecondary} />
              <View style={styles.fill}>
                <Txt weight={500}>{toggle.title}</Txt>
                <Txt variant="bodyXs" color={theme.fgMuted}>
                  {toggle.caption}
                </Txt>
              </View>
              <SwitchMark on={value} />
            </Pressable>
          );
        })}
      </Group>
      {error ?? preferences.error ? (
        <Txt variant="bodyXs" color={theme.dangerFg} testID="settings-error">
          {error ?? preferences.error}
        </Txt>
      ) : null}
    </Section>
  );

  /** Phones only: the tablet shows one student at a time and has its own «الطالب التالي» button. */
  const attendance = (
    <Section title="الحضور">
      <Group>
        <Pressable
          onPress={() => setAutoScroll(!autoScroll)}
          style={({ pressed }) => [styles.toggle, pressed && { backgroundColor: theme.subtle }]}
          accessibilityRole="switch"
          accessibilityState={{ checked: autoScroll }}
          accessibilityLabel="تمرير تلقائي بعد تسجيل الحالة"
          testID="toggle-auto-scroll">
          <Icon name="chevronDown" size={20} color={theme.fgSecondary} />
          <View style={styles.fill}>
            <Txt weight={500}>تمرير تلقائي بعد تسجيل الحالة</Txt>
            <Txt variant="bodyXs" color={theme.fgMuted}>
              تنتقل القائمة إلى الطالب التالي بعد كل حالة جديدة
            </Txt>
          </View>
          <SwitchMark on={autoScroll} />
        </Pressable>
      </Group>
    </Section>
  );

  const appearance = (
    <Section title="المظهر">
      <Segmented options={APPEARANCE} value={preference} onChange={setPreference} testID="appearance" />
      <Txt variant="bodyXs" color={theme.fgMuted}>
        «تلقائي» يتبع إعداد جهازك.
      </Txt>
    </Section>
  );

  const accountSection = (
    <Section title="الحساب">
      <Group>
        <GroupRow
          icon="lock"
          title="تغيير كلمة السر"
          onPress={() => router.push('/change-password')}
          testID="change-password"
        />
        <GroupRow icon="users" title="إدارة الحسابات" onPress={() => setAccounts(true)} testID="manage-accounts" />
      </Group>
    </Section>
  );

  const about = (
    <Section title="عن التطبيق">
      <Group>
        <GroupRow icon="building" title="النادي" value={clubLabel(account)} />
        <GroupRow icon="info" title="الإصدار" value={APP_VERSION} />
      </Group>
    </Section>
  );

  const leave = (
    <Button label="تسجيل الخروج" icon="logout" variant="outline" size="lg" onPress={() => setConfirming(true)} testID="sign-out" />
  );

  return (
    <>
      <Screen header={<TabHeader title="الإعدادات" />}>
        {tablet ? (
          <View style={styles.columns}>
            <View style={styles.column}>
              {profile}
              {notifications}
              {accountSection}
            </View>
            <View style={styles.column}>
              {appearance}
              {about}
              {leave}
            </View>
          </View>
        ) : (
          <>
            {profile}
            {notifications}
            {attendance}
            {appearance}
            {accountSection}
            {about}
            {leave}
          </>
        )}
      </Screen>

      <AccountSheet visible={accounts} onClose={() => setAccounts(false)} />
      <ConfirmSheet
        visible={confirming}
        title="تسجيل الخروج؟"
        subtitle={`${fullName(account.user)} · ${clubLabel(account)}`}
        text={
          unsent > 0
            ? `لديك ${counted(unsent, { one: 'تغيير واحد لم يُرسل', two: 'تغييران لم يُرسلا', few: 'تغييرات لم تُرسل', many: 'تغييرًا لم يُرسل' })} إلى السيرفر بعد، وسيُحذف عند الخروج.`
            : 'ستحتاج البريد الإلكتروني وكلمة السر للدخول مرة أخرى على هذا الجهاز.'
        }
        confirm={unsent > 0 ? 'الخروج وحذف التغييرات' : 'تسجيل الخروج'}
        loading={signingOut}
        onConfirm={() => {
          setSigningOut(true);
          void signOut();
        }}
        onClose={() => setConfirming(false)}
        testID="sign-out-confirm"
      />
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Txt variant="bodySm" color={theme.fgMuted}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  section: {
    gap: 8,
  },
  toggle: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dimmed: {
    opacity: 0.5,
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  column: {
    flex: 1,
    gap: 16,
  },
});
