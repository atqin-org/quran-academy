import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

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
import { checkForAppUpdate, downloadAppUpdate, useAppUpdate, type AppUpdate } from '@/lib/app-update';
import { setAutoScroll, useAutoScroll } from '@/lib/auto-scroll';
import { counted } from '@/lib/labels';
import { pushPermission, type PushPermission } from '@/lib/push';
import { fullName, useAuth } from '@/store/auth-store';
import { useSyncState } from '@/sync/hooks';
import { useThemePreference, type ThemePreference } from '@/theme/theme-preference';
import { useTheme } from '@/theme/use-theme';

const APPEARANCE: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'فاتح' },
  { value: 'dark', label: 'داكن' },
  { value: 'system', label: 'تلقائي' },
];

const UPDATE_CAPTION: Record<Exclude<AppUpdate['status'], 'available'>, string> = {
  unknown: 'اضغط للتحقق من وجود إصدار أحدث',
  checking: 'جارٍ التحقق…',
  current: 'لديك أحدث إصدار',
  failed: 'تعذّر التحقق، اضغط للمحاولة مجددًا',
};

/** Settings tab: account, the ways into the other settings, and sign-out. */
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
  const update = useAppUpdate();
  const [updating, setUpdating] = useState(false);

  if (!account || !api) return null;

  const unsent = sync.outbox.filter((item) => item.accountId === account.id).length;

  const profile = (
    <View testID="profile">
      <AccountRow account={account} onPress={() => setAccounts(true)} testID="profile-name" />
    </View>
  );

  const notifications = (
    <Section title="الإشعارات">
      <Group>
        <GroupRow
          icon="bell"
          title="إعدادات الإشعارات"
          caption={
            permission === 'denied' ? 'متوقفة في إعدادات الهاتف' : 'اختر ما يصلك: في التطبيق، بالبريد أو على الجوال'
          }
          onPress={() => router.push('/notification-settings')}
          testID="open-notification-settings"
        />
      </Group>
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
        {update.supported ? (
          <GroupRow
            icon="download"
            title="تحديث التطبيق"
            caption={
              update.status === 'available'
                ? `يتوفر الإصدار ${update.release?.version ?? ''}، اضغط لتنزيله`
                : UPDATE_CAPTION[update.status]
            }
            trailing={update.release ? <View style={[styles.dot, { backgroundColor: theme.warning }]} /> : undefined}
            onPress={
              update.release
                ? () => setUpdating(true)
                : update.status === 'checking'
                  ? undefined
                  : () => void checkForAppUpdate({ force: true })
            }
            testID="app-update"
          />
        ) : null}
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
        visible={updating && update.release !== null}
        title={`تحديث التطبيق إلى ${update.release?.version ?? ''}`}
        subtitle={`الإصدار الحالي ${APP_VERSION}`}
        text="سيُنزَّل ملف التحديث عبر المتصفح. عند اكتمال التنزيل افتحه واختر «تحديث». حساباتك وبياناتك تبقى كما هي."
        confirm="تنزيل التحديث"
        danger={false}
        onConfirm={() => {
          setUpdating(false);
          if (update.release) void downloadAppUpdate(update.release);
        }}
        onClose={() => setUpdating(false)}
        testID="app-update-confirm"
      />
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
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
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
