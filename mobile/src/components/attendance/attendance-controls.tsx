import { useEffect, useEffectEvent, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ApiHizb, ApiRepetition, ApiSessionStudent, AttendanceStatus } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Field } from '@/components/ui/input';
import { Txt } from '@/components/ui/txt';
import {
  canRecordMemorization,
  counted,
  memorizedHizbs,
  RATING_LABEL,
  REASON_FIELD,
  STATUS_CHOICES,
  STATUS_LABEL,
} from '@/lib/labels';
import { radius } from '@/theme/tokens';
import { STATUS_ICON, statusColor } from '@/theme/tone';
import { useSelection, useTheme } from '@/theme/use-theme';

type StatusPickerProps = {
  studentId: number;
  value: AttendanceStatus | null;
  disabled: boolean;
  onChange: (status: AttendanceStatus) => void;
};

/** The five statuses: icon and word each, colour only in the icon. Tapping the chosen one again unpicks it. */
export function StatusPicker({ studentId, value, disabled, onChange }: StatusPickerProps) {
  const theme = useTheme();
  const selection = useSelection();
  return (
    <View style={styles.statuses}>
      {STATUS_CHOICES.map(({ status, label }) => {
        const selected = status === value;
        return (
          <Pressable
            key={status}
            onPress={() => onChange(status)}
            disabled={disabled}
            style={({ pressed }) => [
              styles.status,
              {
                backgroundColor: selected ? selection.fill : pressed ? theme.subtle : theme.background,
                borderColor: selected ? selection.fill : theme.border,
              },
              disabled && !selected && styles.dimmed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={STATUS_LABEL[status]}
            accessibilityHint={selected ? 'اضغط مرة أخرى للإلغاء' : undefined}
            testID={`status-${studentId}-${status}`}>
            <Icon name={STATUS_ICON[status]} size={20} color={selected ? selection.text : statusColor(theme, status).dot} />
            <Txt size={13} lh={18} color={selected ? selection.text : theme.fgSecondary} align="center" numberOfLines={1}>
              {label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

type AttendanceControlsProps = {
  student: ApiSessionStudent;
  ahzab: ApiHizb[];
  /** Name of a listener on the roster, by student id. */
  listenerName: (repetition: ApiRepetition) => string;
  onStatus: (status: AttendanceStatus) => void;
  /** Called with the new reason once the teacher stops typing. */
  onReason: (reason: string) => void;
  onHifdh: () => void;
  onTikrar: () => void;
};

/** Everything that can be recorded for one student in a session. What is offered depends on the status. */
export function AttendanceControls({
  student,
  ahzab,
  listenerName,
  onStatus,
  onReason,
  onHifdh,
  onTikrar,
}: AttendanceControlsProps) {
  const attendance = student.attendance;
  const archived = student.is_deleted;
  const reason = attendance ? REASON_FIELD[attendance.status] : undefined;
  const attends = attendance?.status === 'present' || attendance?.status === 'late_excused';

  const memorization = describeMemorization(student, ahzab);
  const repetition = describeRepetitions(student.repetitions);
  const canRepeat = !archived && memorizedHizbs(student).length > 0;
  const canMemorize = canRecordMemorization(student);

  const buttons = [
    memorization ? null : (
      <Button
        key="hifdh"
        label="تسجيل الحفظ"
        icon="book"
        variant="outline"
        size="lg"
        disabled={!canMemorize}
        onPress={onHifdh}
        style={styles.fill}
        testID={`hifdh-${student.id}`}
      />
    ),
    repetition ? null : (
      <Button
        key="tikrar"
        label="تسجيل التكرار"
        icon="repeat"
        variant="outline"
        size="lg"
        disabled={!canRepeat}
        onPress={onTikrar}
        style={styles.fill}
        testID={`tikrar-${student.id}`}
      />
    ),
  ].filter(Boolean);

  return (
    <View style={styles.controls}>
      <StatusPicker studentId={student.id} value={attendance?.status ?? null} disabled={archived} onChange={onStatus} />

      {attendance && reason ? (
        <ReasonField
          key={attendance.status}
          initial={attendance.reason ?? ''}
          label={reason.label}
          placeholder={reason.placeholder}
          editable={!archived}
          onCommit={onReason}
          testID={`reason-${student.id}`}
        />
      ) : null}

      {memorization ? (
        <RecordRow
          icon="book"
          title="الحفظ"
          text={memorization}
          disabled={!canMemorize}
          onPress={onHifdh}
          testID={`hifdh-${student.id}`}
        />
      ) : null}
      {repetition ? (
        <RecordRow
          icon="repeat"
          title={`التكرار · المستظهر: ${listenerName(student.repetitions[0])}`}
          text={repetition}
          disabled={!canRepeat}
          onPress={onTikrar}
          testID={`tikrar-${student.id}`}
        />
      ) : null}
      {attends && buttons.length > 0 ? <View style={styles.buttons}>{buttons}</View> : null}
    </View>
  );
}

/** "الحزب 52 · الثمن 8 · جيد جدًا", or null when nothing is recorded. */
export function describeMemorization(student: ApiSessionStudent, ahzab: ApiHizb[]): string | null {
  const attendance = student.attendance;
  if (!attendance?.hizb_id) return null;
  const hizb = ahzab.find((item) => item.id === attendance.hizb_id);
  const thoman = hizb?.athman.find((item) => item.id === attendance.thoman_id);
  return [
    hizb ? `الحزب ${hizb.number}` : 'مسجّل',
    thoman && `الثمن ${thoman.number}`,
    attendance.memorization_rating && RATING_LABEL[attendance.memorization_rating],
  ]
    .filter(Boolean)
    .join(' · ');
}

export function describeRepetitions(repetitions: ApiRepetition[]): string | null {
  if (repetitions.length === 0) return null;
  const mistakes = repetitions
    .flatMap((item) => item.thumns)
    .reduce((sum, thumn) => sum + (thumn.result === 'bad' ? (thumn.mistakes_count ?? 1) : 0), 0);
  const rating = repetitions.length === 1 ? repetitions[0].overall_rating : null;
  return [
    repetitions.length === 1
      ? `الحزب ${repetitions[0].hizb_number}`
      : `الأحزاب ${repetitions.map((item) => item.hizb_number).join('، ')}`,
    mistakes > 0 ? counted(mistakes, { one: 'خطأ واحد', two: 'خطآن', few: 'أخطاء', many: 'خطأ' }) : 'دون أخطاء',
    rating && RATING_LABEL[rating],
  ]
    .filter(Boolean)
    .join(' · ');
}

type RecordRowProps = {
  icon: IconName;
  title: string;
  text: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
};

/** What was recorded, pressed to change it. */
function RecordRow({ icon, title, text, disabled, onPress, testID }: RecordRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.record, { backgroundColor: pressed ? theme.subtleStrong : theme.subtle }]}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={`${title}، ${text}، تعديل`}
      testID={testID}>
      <Icon name={icon} size={20} color={theme.fgSecondary} />
      <View style={styles.fill}>
        <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
          {title}
        </Txt>
        <Txt weight={600}>{text}</Txt>
      </View>
      {disabled ? null : <Icon name="pencil" size={18} color={theme.fgSecondary} />}
    </Pressable>
  );
}

type ReasonFieldProps = {
  initial: string;
  label: string;
  placeholder: string;
  editable: boolean;
  onCommit: (reason: string) => void;
  testID: string;
};

/** How long after the last keystroke the reason is sent. */
const REASON_SAVE_DELAY = 700;

/**
 * Reason for a late, excused or removed student. Saved shortly after typing
 * stops, since hiding the keyboard or leaving the screen never blurs the field.
 */
function ReasonField({ initial, label, placeholder, editable, onCommit, testID }: ReasonFieldProps) {
  const [value, setValue] = useState(initial);
  const commit = useEffectEvent(onCommit);

  useEffect(() => {
    const next = value.trim();
    if (next === initial.trim()) return;
    const timer = setTimeout(() => commit(next), REASON_SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [value, initial]);

  return (
    <Field
      label={label}
      value={value}
      onChangeText={setValue}
      editable={editable}
      placeholder={placeholder}
      maxLength={255}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  controls: {
    gap: 12,
  },
  statuses: {
    flexDirection: 'row',
    gap: 8,
  },
  status: {
    flex: 1,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  dimmed: {
    opacity: 0.5,
  },
  buttons: {
    flexDirection: 'row',
    gap: 8,
  },
  record: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.lg,
  },
});
