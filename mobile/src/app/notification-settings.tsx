import { Redirect, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiNotificationPreference, NotificationType } from '@/api/types';
import { DetailHeader, Screen } from '@/components/screen';
import { Banner } from '@/components/ui/banner';
import { Group } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError } from '@/components/ui/state-view';
import { Txt } from '@/components/ui/txt';
import { pushPermission, type PushPermission } from '@/lib/push';
import { useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey, syncStore } from '@/sync/store';
import { useTheme } from '@/theme/use-theme';

type Channel = 'in_app' | 'email' | 'push';

/** The three ways an alert can reach the user, as on the website's profile. */
const CHANNELS: { key: Channel; label: string }[] = [
  { key: 'in_app', label: 'التطبيق' },
  { key: 'email', label: 'البريد' },
  { key: 'push', label: 'الجوال' },
];

/** For each kind of alert: whether it shows in the app, is sent by email, and comes to the phone. */
export default function NotificationSettingsScreen() {
  const theme = useTheme();
  const { ready, account, api } = useAuth();
  const [error, setError] = useState<string | null>(null);
  /** Choices changed but not yet confirmed by the server. */
  const [changed, setChanged] = useState<Partial<Record<NotificationType, Partial<Record<Channel, boolean>>>>>({});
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

  const preferencesKey = account && api ? cacheKey.preferences(account.id) : null;
  const preferences = useCached<ApiNotificationPreference[]>(preferencesKey, () => api!.notificationPreferences());

  if (!ready) return null;
  if (!account || !api || !preferencesKey) return <Redirect href="/sign-in" />;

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

  return (
    <Screen
      header={<DetailHeader title="الإشعارات" subtitle="اختر ما يصلك، وكيف" />}
      onRefresh={preferences.reload}
      refreshing={preferences.loading && preferences.data !== null}>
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

      {error ? (
        <Txt variant="bodyXs" color={theme.dangerFg} testID="settings-error">
          {error}
        </Txt>
      ) : null}

      {preferences.data ? (
        <>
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
          <Txt variant="bodyXs" color={theme.fgMuted}>
            «التطبيق» يُظهر التنبيه في قائمة الإشعارات. «الجوال» يرسله إلى هذا الهاتف وكل هاتف سجّلت الدخول فيه.
          </Txt>
        </>
      ) : preferences.loading ? (
        <SkeletonList rows={5} />
      ) : (
        <LoadError title="تعذّر تحميل الإعدادات" message={preferences.error} onRetry={preferences.reload} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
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
});
