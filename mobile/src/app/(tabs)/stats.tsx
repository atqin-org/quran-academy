import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ApiStatistics } from '@/api/types';
import { Screen, TabHeader } from '@/components/screen';
import { MetricCard } from '@/components/stat-tiles';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip, ChipRow, Segmented } from '@/components/ui/chip';
import { ProgressBar } from '@/components/ui/progress';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError } from '@/components/ui/state-view';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { RATING_LABEL, RATINGS, studentName, studentsCount } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey } from '@/sync/store';
import { ratingColor } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

const percent = (value: number | null) => (value === null ? '—' : `${Math.round(value)}%`);

export default function StatsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const tablet = useIsTablet();
  const { account, api } = useAuth();
  const [programId, setProgramId] = useState<number | null>(null);
  const [kind, setKind] = useState<'memorization' | 'repetition'>('memorization');

  const accountId = account && api ? account.id : null;
  const programs = useCached(accountId && cacheKey.programs(accountId), () => api!.programs());
  const stats = useCached<ApiStatistics>(accountId && cacheKey.statistics(accountId, programId), () =>
    api!.statistics(programId),
  );
  const data = stats.data;
  const ratings = data?.ratings[kind];
  const highest = ratings ? Math.max(1, ...Object.values(ratings)) : 1;

  return (
    <Screen
      header={<TabHeader title="الإحصاء" subtitle={data ? studentsCount(data.students_count) : undefined} />}
      onRefresh={stats.reload}
      refreshing={stats.loading && data !== null}>
      <ChipRow>
        <Chip label="كل البرامج" selected={programId === null} onPress={() => setProgramId(null)} />
        {(programs.data ?? []).map((program) => (
          <Chip
            key={program.id}
            label={program.name}
            selected={programId === program.id}
            onPress={() => setProgramId(program.id)}
          />
        ))}
      </ChipRow>

      {!data || !ratings ? (
        stats.loading ? (
          <SkeletonList hero rows={3} />
        ) : (
          <LoadError title="تعذّر تحميل الإحصاء" message={stats.error} onRetry={stats.reload} />
        )
      ) : (
        <>
          <View style={styles.metrics}>
            <MetricCard icon="book" tone="success" value={percent(data.memorization.average_percentage)} label="متوسط الحفظ" />
            <MetricCard icon="repeat" tone="info" value={percent(data.repetition.average_percentage)} label="متوسط التكرار" />
            <MetricCard icon="userCheck" tone="warning" value={percent(data.attendance.rate)} label="متوسط الحضور" />
          </View>

          <View style={tablet ? styles.columns : styles.stack}>
            <View style={[styles.stack, tablet && styles.fill]}>
              {data.programs.length > 0 ? (
                <Card style={styles.card}>
                  <Txt variant="h5">تقدّم البرامج</Txt>
                  {data.programs.map((program) => {
                    const share = program.sessions_total ? (program.sessions_completed / program.sessions_total) * 100 : 0;
                    return (
                      <View key={program.id} style={styles.item}>
                        <View style={styles.between}>
                          <Txt weight={600} numberOfLines={1} style={styles.shrink}>
                            {program.name}
                          </Txt>
                          <Txt variant="numSm">{percent(share)}</Txt>
                        </View>
                        <ProgressBar percent={share} />
                        <Txt variant="bodyXs" color={theme.fgMuted}>
                          {`${program.sessions_completed} من ${program.sessions_total} حصة`}
                        </Txt>
                      </View>
                    );
                  })}
                </Card>
              ) : null}

              <Card style={styles.card}>
                <Txt variant="h5">توزيع التقييمات</Txt>
                <Segmented
                  options={[
                    { value: 'memorization', label: 'الحفظ' },
                    { value: 'repetition', label: 'التكرار' },
                  ]}
                  value={kind}
                  onChange={setKind}
                  testID="ratings-kind"
                />
                {RATINGS.map((rating) => (
                  <View key={rating} style={styles.rating}>
                    <Txt variant="bodySm" style={styles.ratingLabel}>
                      {RATING_LABEL[rating]}
                    </Txt>
                    <View style={styles.fill}>
                      <ProgressBar percent={(ratings[rating] / highest) * 100} color={ratingColor(theme, rating)} />
                    </View>
                    <Txt variant="numSm" align="end" style={styles.ratingCount}>
                      {ratings[rating]}
                    </Txt>
                  </View>
                ))}
              </Card>
            </View>

            {data.ranking.length > 0 ? (
              <Card style={[styles.card, tablet && styles.fill]}>
                <Txt variant="h5">الأفضل في الحفظ</Txt>
                {data.ranking.slice(0, tablet ? 8 : 3).map((student, index) => (
                  <Pressable
                    key={student.id}
                    onPress={() => router.push({ pathname: '/student/[id]', params: { id: student.id } })}
                    style={styles.rank}
                    accessibilityRole="button">
                    <View style={[styles.place, { backgroundColor: index < 3 ? theme.successSoft : theme.subtle }]}>
                      <Txt variant="numSm" align="center" color={index < 3 ? theme.successFg : undefined}>
                        {index + 1}
                      </Txt>
                    </View>
                    <Txt weight={500} numberOfLines={1} style={styles.fill}>
                      {studentName(student)}
                    </Txt>
                    <Txt variant="numSm">{percent(student.memorization.percentage)}</Txt>
                  </Pressable>
                ))}
                <Button label="عرض كل الطلاب" variant="ghost" onPress={() => router.navigate('/students')} />
              </Card>
            ) : null}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  metrics: {
    flexDirection: 'row',
    gap: 8,
  },
  stack: {
    gap: 16,
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  card: {
    gap: 14,
  },
  item: {
    gap: 6,
  },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ratingLabel: {
    width: 64,
  },
  ratingCount: {
    width: 32,
  },
  rank: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  place: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
  },
});
