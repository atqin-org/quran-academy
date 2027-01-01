import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ApiProgram } from '@/api/types';
import { daysLabel, programAudience, programPeriod } from '@/components/programs/program-draft';
import { DetailHeader, Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError, StateView } from '@/components/ui/state-view';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { sessionsCount } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey } from '@/sync/store';
import { toneColor } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

/** Every program the user can manage, and the way to add one. */
export default function ProgramsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const tablet = useIsTablet();
  const { ready, account, api } = useAuth();
  const accountId = account && api ? account.id : null;
  const programs = useCached<ApiProgram[]>(accountId && cacheKey.programs(accountId), () => api!.programs());

  // Coming back from a program that was added, edited or deleted.
  const { reload } = programs;
  const seenFocus = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seenFocus.current) reload();
      seenFocus.current = true;
    }, [reload]),
  );

  if (!ready) return null;
  if (!account) return <Redirect href="/sign-in" />;

  const list = programs.data;
  const tint = toneColor(theme, 'info');

  return (
    <Screen
      header={<DetailHeader title="البرامج" subtitle={list ? `${list.length} برنامج` : undefined} />}
      onRefresh={programs.reload}
      refreshing={programs.loading && list !== null}
      footer={
        <Button
          label="برنامج جديد"
          icon="plus"
          size="lg"
          onPress={() => router.push('/program-form')}
          style={styles.fill}
          testID="add-program"
        />
      }>
      {list === null ? (
        programs.loading ? (
          <SkeletonList rows={5} />
        ) : (
          <LoadError title="تعذّر تحميل البرامج" message={programs.error} onRetry={programs.reload} />
        )
      ) : list.length === 0 ? (
        <StateView
          icon="calendarDays"
          title="لا توجد برامج بعد"
          text="البرنامج يحدّد أيام الحصص لفئة أو فوج. أنشئ أول برنامج لتظهر حصصه في الصفحة الرئيسية."
          testID="no-programs"
        />
      ) : (
        <View style={tablet ? styles.grid : styles.stack}>
          {list.map((program) => {
            const period = programPeriod(program);
            const days = daysLabel(program.days_of_week);
            return (
              <Card
                key={program.id}
                onPress={() => router.push({ pathname: '/program/[id]', params: { id: program.id } })}
                style={[styles.card, tablet && styles.half]}
                accessibilityLabel={program.name}
                testID={`program-card-${program.id}`}>
                <View style={[styles.icon, { backgroundColor: tint.soft }]}>
                  <Icon name="calendarDays" size={20} color={tint.text} />
                </View>
                <View style={styles.fill}>
                  <Txt variant="bodyLg" lh={24} weight={600} numberOfLines={1}>
                    {program.name}
                  </Txt>
                  <Txt variant="bodySm" color={theme.fgMuted} numberOfLines={1}>
                    {programAudience(program)}
                  </Txt>
                  {period ? (
                    <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
                      {[period, program.sessions_count !== undefined && sessionsCount(program.sessions_count)]
                        .filter(Boolean)
                        .join(' · ')}
                    </Txt>
                  ) : null}
                  {days ? (
                    <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
                      {days}
                    </Txt>
                  ) : null}
                </View>
                <Icon name="chevronLeft" size={18} color={theme.fgSubtle} />
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  stack: {
    gap: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  half: {
    width: '48.5%',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
