import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ApiHizb, ApiRepetition, ApiSessionStudent, AttendanceStatus } from '@/api/types';
import { Avatar } from '@/components/ui/avatar';
import { Badge, CreditsBadge, StatusTag } from '@/components/ui/badge';
import { IconButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Txt } from '@/components/ui/txt';
import { creditsTone, currentHizb, studentName } from '@/lib/labels';
import { useTheme } from '@/theme/use-theme';

import { AttendanceControls } from './attendance-controls';

type StudentCardProps = {
  student: ApiSessionStudent;
  ahzab: ApiHizb[];
  listenerName: (repetition: ApiRepetition) => string;
  /** Has changes recorded on the device that the server has not accepted yet. */
  unsynced: boolean;
  onStatus: (status: AttendanceStatus) => void;
  onReason: (reason: string) => void;
  onDetails: () => void;
  onHifdh: () => void;
  onTikrar: () => void;
};

/** "رقم 12 · الحزب 27" */
export function studentCaption(student: ApiSessionStudent): string {
  const hizb = currentHizb(student.memorization);
  return [`رقم ${student.id}`, student.is_deleted ? 'مؤرشف' : hizb === null ? 'لم يبدأ الحفظ' : `الحزب ${hizb}`].join(' · ');
}

/** One student on the attendance screen. Closed once recorded, so what is left to do stands out. */
export function StudentCard({ student, ahzab, listenerName, unsynced, onDetails, ...actions }: StudentCardProps) {
  const theme = useTheme();
  const attendance = student.attendance;
  const [open, setOpen] = useState(attendance === null);
  const name = studentName(student);
  const tone = creditsTone(student.credits);
  const hasMemorization = attendance?.hizb_id != null;
  const hasRepetition = student.repetitions.length > 0;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Pressable
          onPress={onDetails}
          style={styles.identity}
          accessibilityRole="button"
          accessibilityLabel={`${name}، عرض التفاصيل`}
          testID={`student-${student.id}`}>
          <Avatar name={name} />
          <View style={styles.names}>
            <Txt variant="bodyLg" lh={24} weight={500} numberOfLines={1}>
              {name}
            </Txt>
            <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
              {studentCaption(student)}
            </Txt>
            {tone === 'warning' || tone === 'danger' ? (
              <View style={styles.credits}>
                <CreditsBadge credits={student.credits} />
              </View>
            ) : null}
          </View>
        </Pressable>
        <IconButton
          icon={open ? 'chevronUp' : 'chevronDown'}
          label={open ? 'إخفاء' : 'إظهار'}
          variant="ghost"
          onPress={() => setOpen((value) => !value)}
          testID={`toggle-${student.id}`}
        />
      </View>

      {!open || unsynced ? (
        <View style={styles.summary}>
          {open ? null : attendance ? <StatusTag status={attendance.status} /> : <Badge label="لم يُسجّل بعد" />}
          {unsynced ? (
            <View testID={`unsynced-${student.id}`}>
              <Badge icon="clock" label="بانتظار المزامنة" />
            </View>
          ) : null}
          {!open && (hasMemorization || hasRepetition) ? (
            <Txt variant="bodyXs" color={theme.fgMuted}>
              {hasMemorization && hasRepetition ? 'الحفظ والتكرار مسجّلان' : hasMemorization ? 'الحفظ مسجّل' : 'التكرار مسجّل'}
            </Txt>
          ) : null}
        </View>
      ) : null}

      {open ? (
        <AttendanceControls student={student} ahzab={ahzab} listenerName={listenerName} {...actions} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  identity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  names: {
    flex: 1,
    gap: 2,
  },
  credits: {
    flexDirection: 'row',
  },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
});
