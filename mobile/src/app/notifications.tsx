import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiNotification, ApiNotifications } from '@/api/types';
import { PagedList } from '@/components/paged-list';
import { DetailHeader, Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError, StateView } from '@/components/ui/state-view';
import { useToast } from '@/components/ui/toast';
import { Txt } from '@/components/ui/txt';
import { usePages } from '@/hooks/use-pages';
import { serverClock } from '@/lib/labels';
import { describeNotification, timeAgo } from '@/lib/notifications';
import { managesStudents } from '@/lib/roles';
import { useAuth } from '@/store/auth-store';
import { cacheKey } from '@/sync/store';
import { radius } from '@/theme/tokens';
import { toneColor } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

export default function NotificationsScreen() {
  const router = useRouter();
  const toast = useToast();
  const { ready, account, api } = useAuth();
  const [marking, setMarking] = useState(false);
  const pages = usePages<ApiNotification, ApiNotifications>(
    account && api ? cacheKey.notifications(account.id) : null,
    (page) => api!.notifications(page),
  );

  if (!ready) return null;
  if (!account || !api) return <Redirect href="/sign-in" />;

  const meta = pages.first.data?.meta;
  const unread = meta?.unread_count ?? 0;
  const now = meta ? serverClock(meta.server_time) : 0;
  const canMark = pages.data.some((item) => item.read_at === null && item.dismissable);
  const manages = managesStudents(account.user.role);

  const markAll = async () => {
    setMarking(true);
    try {
      await api.readAllNotifications();
      pages.first.reload();
    } catch (error) {
      toast({ text: error instanceof ApiError ? error.message : 'تعذّر التحديد كمقروء', tone: 'danger' });
    } finally {
      setMarking(false);
    }
  };

  const open = (item: ApiNotification) => {
    const { href } = describeNotification(item, manages);
    if (item.read_at === null && item.dismissable) {
      api.readNotification(item.id).then(pages.first.reload, () => {});
    }
    if (href) router.push(href);
  };

  return (
    <Screen
      scroll={false}
      header={<DetailHeader title="الإشعارات" subtitle={unread > 0 ? `${unread} غير مقروءة` : 'لا جديد'} />}>
      <PagedList
        pages={pages}
        renderItem={(item) => <NotificationRow item={item} now={now} manages={manages} onPress={() => open(item)} />}
        header={
          canMark ? (
            <Button
              label="تحديد الكل كمقروء"
              icon="check"
              variant="ghost"
              loading={marking}
              onPress={markAll}
              style={styles.mark}
              testID="mark-all-read"
            />
          ) : (
            <View />
          )
        }
        placeholder={
          pages.first.loading ? (
            <SkeletonList rows={6} />
          ) : pages.first.error ? (
            <LoadError title="تعذّر تحميل الإشعارات" message={pages.first.error} onRetry={pages.first.reload} />
          ) : (
            <StateView icon="bell" title="لا إشعارات جديدة" text="تصلك هنا تنبيهات الحصص والحضور والمدفوعات." />
          )
        }
      />
    </Screen>
  );
}

type NotificationRowProps = { item: ApiNotification; now: number; manages: boolean; onPress: () => void };

function NotificationRow({ item, now, manages, onPress }: NotificationRowProps) {
  const theme = useTheme();
  const { icon, tone, title, text } = describeNotification(item, manages);
  const unread = item.read_at === null;
  return (
    <Card
      onPress={onPress}
      style={styles.row}
      accessibilityLabel={`${title}، ${text}${unread ? '، غير مقروء' : ''}`}
      testID={`notification-${item.type}`}>
      <View style={[styles.icon, { backgroundColor: theme.subtle }]}>
        <Icon name={icon} size={18} color={tone === 'neutral' ? theme.fgSecondary : toneColor(theme, tone).dot} />
      </View>
      <View style={styles.fill}>
        <Txt weight={unread ? 600 : 500}>{title}</Txt>
        <Txt variant="bodySm" color={theme.fgMuted}>
          {text}
        </Txt>
      </View>
      <View style={styles.side}>
        {item.created_at ? (
          <Txt variant="bodyXs" color={theme.fgMuted}>
            {timeAgo(item.created_at, now)}
          </Txt>
        ) : null}
        {unread ? <View style={[styles.dot, { backgroundColor: theme.info }]} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  mark: {
    alignSelf: 'flex-start',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  icon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  side: {
    alignItems: 'flex-end',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
