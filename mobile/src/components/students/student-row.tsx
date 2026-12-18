import { StyleSheet, View } from 'react-native';

import type { ApiStudent } from '@/api/types';
import { Avatar } from '@/components/ui/avatar';
import { CreditsBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ltr, Txt } from '@/components/ui/txt';
import { slashDate, studentName } from '@/lib/labels';
import { useTheme } from '@/theme/use-theme';

type StudentRowProps = {
  student: ApiStudent;
  /** What the trailing figure shows: progress for teachers, the balance for who takes payments. */
  show: 'memorization' | 'balance';
  selected?: boolean;
  onPress: () => void;
};

export function StudentRow({ student, show, selected = false, onPress }: StudentRowProps) {
  const theme = useTheme();
  const name = studentName(student);
  const caption =
    show === 'balance' && student.last_payment_at !== undefined
      ? student.last_payment_at
        ? `آخر دفعة ${slashDate(student.last_payment_at)}`
        : 'لا توجد دفعات'
      : [
          `رقم ${student.id}`,
          show === 'memorization' && student.attendance.percentage !== null
            ? `الحضور ${Math.round(student.attendance.percentage)}%`
            : student.category?.name,
        ]
          .filter(Boolean)
          .join(' · ');
  return (
    <Card emphasis={selected} onPress={onPress} style={styles.row} accessibilityLabel={name} testID={`student-row-${student.id}`}>
      <Avatar name={name} />
      <View style={styles.fill}>
        <Txt variant="bodyLg" lh={24} weight={500} numberOfLines={1}>
          {name}
        </Txt>
        <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
          {caption}
        </Txt>
      </View>
      {show === 'balance' ? (
        <CreditsBadge credits={student.credits} />
      ) : (
        <View style={styles.figure}>
          <Txt variant="numSm" align="center">
            {ltr(`${student.memorization.total_hizbs}/60`)}
          </Txt>
          <Txt size={12} lh={16} color={theme.fgMuted} align="center">
            الحفظ
          </Txt>
        </View>
      )}
      <Icon name="chevronLeft" size={18} color={theme.fgSubtle} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  fill: {
    flex: 1,
  },
  figure: {
    minWidth: 44,
  },
});
