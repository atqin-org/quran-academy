import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ApiSessionStudent } from '@/api/types';
import { describeMemorization, describeRepetitions } from '@/components/attendance/attendance-controls';
import { useSessionSheet } from '@/components/attendance/use-session-sheet';
import { DetailHeader, Screen, ScreenFooter } from '@/components/screen';
import { SessionMenu } from '@/components/sessions/session-menu';
import { CountTiles } from '@/components/stat-tiles';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Group, SectionTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ProgressBar } from '@/components/ui/progress';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError } from '@/components/ui/state-view';
import { Txt } from '@/components/ui/txt';
import { slashDate, STATUS_LABEL, studentName, timeRange, weekday } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { statusColor } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

/** What was recorded in a past session, to read. Corrections open the attendance screen. */
export default function SessionRecordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const router = useRouter();
  const theme = useTheme();
  const { ready, account, api } = useAuth();
  const { sheetData, sheet, ahzab, roster, recorded, count } = useSessionSheet(account, api, sessionId);

  if (!ready) return null;
  if (!account) return <Redirect href="/sign-in" />;

  if (!sheet) {
    return (
      <Screen header={<DetailHeader title={`الجلسة ${sessionId}`} />}>
        {sheetData.loading ? (
          <SkeletonList rows={6} />
        ) : (
          <LoadError
            title="تعذّر فتح الحصة"
            message={sheetData.offline ? 'هذه الحصة غير محفوظة على الجهاز. اتصل بالإنترنت لفتحها.' : sheetData.error}
            onRetry={sheetData.reload}
          />
        )}
      </Screen>
    );
  }

  const { session } = sheet;
  const attended = count('present') + count('late_excused');
  const complete = roster.length > 0 && recorded === roster.length;

  const details = (student: ApiSessionStudent) =>
    [
      student.attendance ? STATUS_LABEL[student.attendance.status] : 'لم يُسجّل',
      student.attendance?.reason,
      describeMemorization(student, ahzab)?.replace(/^/, 'الحفظ: '),
      describeRepetitions(student.repetitions)?.replace(/^/, 'التكرار: '),
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <View style={styles.fill}>
      <Screen
        header={
          <DetailHeader
            title={`الجلسة ${session.id}`}
            subtitle={[`${weekday(session.session_date)} ${slashDate(session.session_date)}`, timeRange(session), session.program?.name]
              .filter(Boolean)
              .join(' · ')}
            trailing={
              <SessionMenu
                session={session}
                onCanceled={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              />
            }
          />
        }
        onRefresh={sheetData.reload}
        refreshing={sheetData.loading}>
        <Card style={styles.card}>
          <View style={styles.top}>
            <View>
              <Txt variant="numMd">{`${attended} من ${roster.length}`}</Txt>
              <Txt variant="bodyXs" color={theme.fgMuted}>
                حضروا هذه الحصة
              </Txt>
            </View>
            <Badge
              dot
              tone={complete ? 'success' : 'warning'}
              label={complete ? 'مكتملة' : recorded === 0 ? 'لم تُسجّل' : `${roster.length - recorded} دون حالة`}
            />
          </View>
          <ProgressBar percent={roster.length ? (attended / roster.length) * 100 : 0} />
          <CountTiles
            items={[
              { label: 'حاضر', value: count('present') },
              { label: 'متأخر', value: count('late_excused'), color: theme.lateFg },
              { label: 'معذور', value: count('excused'), color: theme.excusedFg },
              { label: 'غائب', value: count('absent'), color: theme.absentFg },
              { label: 'مطرود', value: count('kicked') },
            ]}
          />
        </Card>

        <SectionTitle title="الطلاب" />
        {roster.length > 0 ? (
          <Group>
            {roster.map((student) => (
              <Pressable
                key={student.id}
                onPress={() => router.push({ pathname: '/student/[id]', params: { id: student.id } })}
                style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.subtle }]}
                accessibilityRole="button"
                testID={`record-${student.id}`}>
                <View
                  style={[
                    styles.dot,
                    student.attendance
                      ? { backgroundColor: statusColor(theme, student.attendance.status).dot }
                      : { borderWidth: 1.5, borderColor: theme.borderStrong },
                  ]}
                />
                <View style={styles.fill}>
                  <Txt weight={500}>{studentName(student)}</Txt>
                  <Txt variant="bodyXs" color={theme.fgMuted}>
                    {details(student)}
                  </Txt>
                </View>
                <Icon name="chevronLeft" size={16} color={theme.fgSubtle} />
              </Pressable>
            ))}
          </Group>
        ) : (
          <Txt color={theme.fgMuted}>لا يوجد طلاب في هذه الحصة.</Txt>
        )}
      </Screen>
      <ScreenFooter>
        <Button
          label="تعديل الحضور"
          icon="pencil"
          variant="outline"
          size="lg"
          style={styles.fill}
          onPress={() => router.push({ pathname: '/session/[id]', params: { id: session.id } })}
          testID="edit-attendance"
        />
      </ScreenFooter>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  card: {
    gap: 12,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
