import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { ApiSessionStudent, ApiStudentDetail } from '@/api/types';
import { ActivityList } from '@/components/students/activity-list';
import { BottomSheet, SheetBody, SheetFooter, SheetHeader } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { LoadError } from '@/components/ui/state-view';
import { ProgressBar, QuranProgress } from '@/components/ui/progress';
import { SkeletonList } from '@/components/ui/skeleton';
import { Txt } from '@/components/ui/txt';
import { useLastValue } from '@/hooks/use-last-value';
import { RATING_LABEL, studentName } from '@/lib/labels';
import { useCached } from '@/sync/hooks';
import { cacheKey } from '@/sync/store';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type StudentDetailSheetProps = {
  /** The student to show; `null` closes the sheet. */
  student: ApiSessionStudent | null;
  /** The signed-in account, which the cached profile belongs to. */
  accountId: string;
  /** Fetches the full profile (attendance, credits, history). */
  load: (studentId: number) => Promise<ApiStudentDetail>;
  onClose: () => void;
};

/** A quick look at a student without leaving the attendance screen. */
export function StudentDetailSheet({ student, accountId, load, onClose }: StudentDetailSheetProps) {
  const shown = useLastValue(student);
  return (
    <BottomSheet visible={student !== null} onClose={onClose} maxHeightRatio={0.82}>
      {shown ? <Details key={shown.id} student={shown} accountId={accountId} load={load} onClose={onClose} /> : null}
    </BottomSheet>
  );
}

function Details({ student, accountId, load, onClose }: StudentDetailSheetProps & { student: ApiSessionStudent }) {
  const router = useRouter();
  const theme = useTheme();
  // The sheet row already has the progress figures; the rest comes from the profile.
  const profile = useCached(cacheKey.student(accountId, student.id), () => load(student.id));
  const detail = profile.data;

  return (
    <>
      <SheetHeader
        title={studentName(student)}
        subtitle={[`رقم ${student.id}`, student.group && `فوج ${student.group.name}`].filter(Boolean).join(' · ')}
        onClose={onClose}
      />
      <SheetBody>
        <View style={[styles.panel, { backgroundColor: theme.subtle }]}>
          <Txt weight={500}>التقدّم</Txt>
          <QuranProgress kind="hifdh" hizbs={student.memorization.total_hizbs} percent={student.memorization.percentage} />
          <QuranProgress kind="tikrar" hizbs={student.repetition.tested_hizbs} percent={student.repetition.percentage} />
        </View>

        {detail ? (
          <>
            <View style={[styles.panel, { backgroundColor: theme.subtle }]}>
              <View style={styles.line}>
                <Txt weight={500}>{`الحضور: ${detail.attendance.attended} من ${detail.attendance.total} حصة`}</Txt>
                <Txt variant="numSm">
                  {detail.attendance.percentage === null ? '—' : `${Math.round(detail.attendance.percentage)}%`}
                </Txt>
              </View>
              <ProgressBar percent={detail.attendance.percentage ?? 0} />
              {detail.rating ? (
                <Txt variant="bodyXs" color={theme.fgMuted}>
                  {`آخر تقييم: ${RATING_LABEL[detail.rating]}`}
                </Txt>
              ) : null}
            </View>
            <View style={styles.activity}>
              <Txt variant="h5">آخر النشاط</Txt>
              <ActivityList items={detail.recent_activities} />
            </View>
          </>
        ) : profile.loading ? (
          <SkeletonList rows={2} />
        ) : (
          <LoadError title="تعذّر تحميل الملف" message={profile.error} onRetry={profile.reload} />
        )}
      </SheetBody>
      <SheetFooter>
        <Button
          label="الملف الكامل"
          variant="outline"
          size="lg"
          onPress={() => {
            onClose();
            router.push({ pathname: '/student/[id]', params: { id: student.id } });
          }}
          testID="open-profile"
        />
      </SheetFooter>
    </>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: 8,
    padding: 14,
    borderRadius: radius.xl,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activity: {
    gap: 8,
  },
});
