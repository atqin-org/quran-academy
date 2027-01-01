import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiNotificationPreference, NotificationType } from '@/api/types';
import { Screen, TabHeader } from '@/components/screen';
import { AccountRow, AccountSheet } from '@/components/sheets/account-sheet';
import { ConfirmSheet } from '@/components/sheets/confirm-sheet';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Group, GroupRow } from '@/components/ui/card';
import { Chip, Segmented } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { SwitchMark } from '@/components/ui/switch';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { APP_VERSION, clubLabel } from '@/lib/account';
import { setAutoScroll, useAutoScroll } from '@/lib/auto-scroll';
import { counted } from '@/lib/labels';
import { pushPermission, type PushPermission } from '@/lib/push';
import { fullName, useAuth } from '@/store/auth-store';
import { useCached, useSyncState } from '@/sync/hooks';
import { cacheKey, syncStore } from '@/sync/store';
import { useThemePreference, type ThemePreference } from '@/theme/theme-preference';
import { useTheme } from '@/theme/use-theme';

type Channel = 'in_app' | 'email' | 'push';

/** The three ways an alert can reach the user, as on the website's profile. */
const CHANNELS: { key: Channel; label: string }[] = [
  { key: 'in_app', label: 'التطبيق' },
  { key: 'email', label: 'البريد' },
  { key: 'push', label: 'الجوال' },
];

const APPEARANCE: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'فاتح' },
  { value: 'dark', label: 'داكن' },
  { value: 'system', label: 'تلقائي' },
];

/** Settings tab: account, notification preferences and sign-out. */
export default function SettingsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const tablet = useIsTablet();
  const { preference, setPreference } = useThemePreference();
  const autoScroll = useAutoScroll();
  /** Whether the phone itself lets the app show notifications. Read again on returning from the phone's settings. */
  const [permission, setPermission] = useState<PushPermission>('undetermined');
  useFocusEffect(
    useCallback(() => {
      let current = true;
      void pushPermission().then((value) => {
        if (current) setPermission(value);
      });
      return () => {
        current = false;
      };
    }, []),
  );
  const { account, api, signOut } = useAuth();
  const sync = useSyncState();
  const [accounts, setAccounts] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Choices changed but not yet confirmed by the server. */
  const [changed, setChanged] = useState<Partial<Record<NotificationType, Partial<Record<Channel, boolean>>>>>({});

  const accountId = account && api ? account.id : null;
  const preferencesKey = accountId && cacheKey.preferences(accountId);
  const preferences = useCached<ApiNotificationPreference[]>(preferencesKey, () => api!.notificationPreferences());

  if (!account || !api || !preferencesKey) return null;

  const unsent = sync.outbox.filter((item) => item.accountId === account.id).length;

  const setChannel = async (preference: ApiNotificationPreference, channel: Channel, value: boolean) => {
    // Email goes with the in-app alert: without one there is no other.
    const changes: Partial<Record<Channel, boolean>> =
      channel === 'in_app' && !value ? { in_app: false, email: false } : { [channel]: value };
    setError(null);
    setChanged((current) => ({ ...current, [preference.type]: { ...current[preference.type], ...changes } }));
    try {
      syncStore.putCache(preferencesKey, await api.updateNotificationPreference(preference.type, changes));
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 0
          ? 'تغيير الإشعارات يحتاج إلى اتصال بالإنترنت'
          : failure instanceof ApiError
            ? failure.message
            : 'تعذّر حفظ الإعداد',
      );
    } finally {
      setChanged((current) => ({ ...current, [preference.type]: undefined }));
    }
  };

  const profile = (
    <View testID="profile">
      <AccountRow account={account} onPress={() => setAccounts(true)} testID="profile-name" />
    </View>
  );

  const notifications = (
    <Section title="الإشعارات">
      {permission === 'denied' ? (
        <Banner
          icon="bell"
          tone="warning"
          title="الإشعارات متوقفة في إعدادات الهاتف"
          text="لن يصلك أي تنبيه على هذا الهاتف حتى تسمح بها."
          action="فتح الإعدادات"
          onAction={() => void Linking.openSettings()}
          testID="push-denied"
        />
      ) : null}
      {preferences.data ? (
        <Group>
          {preferences.data.map((preference) => {
            const shown = { ...preference, ...changed[preference.type] };
            return (
              <View key={preference.type} style={styles.preference} testID={`preference-${preference.type}`}>
                <View>
                  <Txt weight={500}>{preference.label}</Txt>
                  <Txt variant="bodyXs" color={theme.fgMuted}>
                    {preference.description}
                  </Txt>
                </View>
                <View style={styles.channels}>
                  {CHANNELS.map(({ key, label }) => {
                    const unavailable =
                      (key === 'email' && (!preference.allow_email || !shown.in_app)) ||
                      (key === 'push' && !preference.allow_push);
                    const on = !unavailable && shown[key];
                    return (
                      <Chip
                        key={key}
                        label={label}
                        selected={on}
                        disabled={unavailable}
                        onPress={() => setChannel(preference, key, !on)}
                        testID={`toggle-${preference.type}-${key}`}
                      />
                    );
                  })}
                </View>
              </View>
            );
          })}
        </Group>
      ) : preferences.loading ? (
        <Txt variant="bodySm" color={theme.fgMuted}>
          جارٍ تحميل الإعدادات...
        </Txt>
      ) : null}
      <Txt variant="bodyXs" color={theme.fgMuted}>
        «الجوال» يعني إشعارًا على هذا الهاتف وكل هاتف سجّلت الدخول فيه.
      </Txt>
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
  preference: {
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  channels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
