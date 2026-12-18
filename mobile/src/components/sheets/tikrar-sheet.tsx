import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type {
  ApiHizb,
  ApiRepetition,
  ApiSessionStudent,
  ApiUser,
  Rating,
  RepetitionSectionInput,
} from '@/api/types';
import { Banner } from '@/components/ui/banner';
import { BottomSheet, SheetBody, SheetFooter, SheetHeader } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Icon, type IconName } from '@/components/ui/icon';
import { Field, FieldShell, SelectField } from '@/components/ui/input';
import { Counter, ValueStepper } from '@/components/ui/stepper';
import { Txt } from '@/components/ui/txt';
import { useLastValue } from '@/hooks/use-last-value';
import { counted, memorizedHizbs, studentName } from '@/lib/labels';
import { fullName } from '@/store/auth-store';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { NoteField } from './note-field';
import { PickerSheet, type PickerOption } from './picker-sheet';
import { RatingPicker } from './rating-picker';

type TikrarSheetProps = {
  /** The student reciting; `null` closes the sheet. */
  student: ApiSessionStudent | null;
  sessionId: number;
  /** The session's roster: classmates may act as the listener (المستظهر). */
  classmates: ApiSessionStudent[];
  /** The signed-in staff member, the other possible listener. */
  supervisor: ApiUser;
  /** The 60 ahzab with their athman, for the ids the API expects. */
  ahzab: ApiHizb[];
  onClose: () => void;
  /** Replaces the student's sections and closes; rejects with an `ApiError` the form shows. */
  onSave: (student: ApiSessionStudent, sections: RepetitionSectionInput[]) => Promise<void>;
};

/** `empty` and `skip` are not sent: a thumn missing from the request was not tested. */
type ThumnState = 'empty' | 'good' | 'bad' | 'skip';

type ThumnEntry = {
  state: ThumnState;
  /** Only meaningful when state is `bad`. */
  mistakes: number;
  note: string;
};

/** Who listened to the recitation: the supervisor or another student. */
type Tester = { kind: 'user' } | { kind: 'student'; studentId: number };

/** One tested hizb while it is being edited. */
type TikrarSegment = {
  key: string;
  /** Hizb number, 1–60. */
  hizb: number | null;
  tester: Tester | null;
  /** Index 0 is thumn 1. */
  thumns: ThumnEntry[];
  rating: Rating | null;
  note: string;
};

/** Order a cell moves through each time it is pressed. */
const CYCLE: ThumnState[] = ['empty', 'good', 'bad', 'skip'];

const STATE_LABEL: Record<ThumnState, string> = {
  empty: 'فارغ',
  good: 'صح',
  bad: 'خطأ',
  skip: 'تخطّي',
};

const MAX_MISTAKES = 99;

function blankSegment(key: string): TikrarSegment {
  return {
    key,
    hizb: null,
    tester: null,
    thumns: Array.from({ length: 8 }, (): ThumnEntry => ({ state: 'empty', mistakes: 1, note: '' })),
    rating: null,
    note: '',
  };
}

/** A saved section, back into its editable form. */
function toSegment(repetition: ApiRepetition, index: number): TikrarSegment {
  const segment = blankSegment(`segment-${index + 1}`);
  for (const thumn of repetition.thumns) {
    segment.thumns[thumn.thoman_number - 1] = {
      state: thumn.result,
      mistakes: Math.max(1, thumn.mistakes_count ?? 1),
      note: thumn.note ?? '',
    };
  }
  return {
    ...segment,
    hizb: repetition.hizb_number,
    tester:
      repetition.tester_student_id !== null
        ? { kind: 'student', studentId: repetition.tester_student_id }
        : { kind: 'user' },
    rating: repetition.overall_rating,
    note: repetition.remark ?? '',
  };
}

/** A saved repetition, back into what the API takes. Used to undo a change. */
export function toSectionInput(repetition: ApiRepetition): RepetitionSectionInput {
  return {
    hizb_id: repetition.hizb_id,
    tester_user_id: repetition.tester_user_id,
    tester_student_id: repetition.tester_student_id,
    overall_rating: repetition.overall_rating,
    remark: repetition.remark,
    thumns: repetition.thumns.map((thumn) =>
      thumn.result === 'bad'
        ? { thoman_id: thumn.thoman_id, result: 'bad', mistakes_count: thumn.mistakes_count ?? undefined, note: thumn.note }
        : { thoman_id: thumn.thoman_id, result: 'good' },
    ),
  };
}

function isComplete(segment: TikrarSegment): boolean {
  return (
    segment.hizb !== null &&
    segment.tester !== null &&
    segment.thumns.some((thumn) => thumn.state !== 'empty')
  );
}

/** "تسجيل التكرار": grade a recitation, one hizb (segment) at a time. */
export function TikrarSheet({ student, ...rest }: TikrarSheetProps) {
  const shown = useLastValue(student);
  return (
    <BottomSheet visible={student !== null} onClose={rest.onClose} dialogWidth={560}>
      {shown ? <TikrarForm key={shown.id} student={shown} {...rest} /> : null}
    </BottomSheet>
  );
}

type TikrarFormProps = Omit<TikrarSheetProps, 'student'> & { student: ApiSessionStudent };

function TikrarForm({ student, sessionId, classmates, supervisor, ahzab, onClose, onSave }: TikrarFormProps) {
  const theme = useTheme();
  const saved = student.repetitions;
  const [segments, setSegments] = useState<TikrarSegment[]>(() =>
    saved.length ? saved.map(toSegment) : [blankSegment('segment-1')],
  );
  const [created, setCreated] = useState(segments.length);
  const [activeIndex, setActiveIndex] = useState(0);
  const [picking, setPicking] = useState<'hizb' | 'tester' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const index = Math.min(activeIndex, segments.length - 1);
  const segment = segments[index];
  const canSave = segments.every(isComplete);

  const update = (patch: Partial<TikrarSegment>) =>
    setSegments((all) => all.map((item) => (item.key === segment.key ? { ...item, ...patch } : item)));

  const updateThumn = (position: number, patch: Partial<ThumnEntry>) =>
    update({ thumns: segment.thumns.map((thumn, at) => (at === position ? { ...thumn, ...patch } : thumn)) });

  const cycleThumn = (position: number) => {
    const current = segment.thumns[position].state;
    updateThumn(position, { state: CYCLE[(CYCLE.indexOf(current) + 1) % CYCLE.length] });
  };

  const addSegment = () => {
    const key = `segment-${created + 1}`;
    setCreated(created + 1);
    // The same person usually listens to the whole repetition.
    setSegments((all) => [...all, { ...blankSegment(key), tester: segment.tester }]);
    setActiveIndex(segments.length);
  };

  const removeSegment = () => {
    setSegments((all) => all.filter((item) => item.key !== segment.key));
    setActiveIndex(Math.max(0, index - 1));
  };

  const count = (state: ThumnState) => segment.thumns.filter((thumn) => thumn.state === state).length;
  const mistakes = segment.thumns
    .map((thumn, position) => ({ thumn, position }))
    .filter(({ thumn }) => thumn.state === 'bad');

  const testerOptions: PickerOption<string>[] = [
    { value: 'user', label: fullName(supervisor), hint: 'أنت' },
    ...classmates
      .filter((classmate) => classmate.id !== student.id && !classmate.is_deleted)
      .map((classmate) => ({
        value: `student-${classmate.id}`,
        label: studentName(classmate),
        hint: `طالب · رقم ${classmate.id}`,
      })),
  ];
  const testerValue =
    segment.tester === null
      ? null
      : segment.tester.kind === 'user'
        ? 'user'
        : `student-${segment.tester.studentId}`;
  const testerName = testerOptions.find((option) => option.value === testerValue)?.label;
  const selectTester = (value: string) => {
    const tester: Tester =
      value === 'user'
        ? { kind: 'user' }
        : { kind: 'student', studentId: Number(value.replace('student-', '')) };
    update({ tester });
  };

  // Repetition is only accepted for ahzab the student has memorized.
  const allowedHizbs = memorizedHizbs(student);
  const hizbPosition = segment.hizb === null ? -1 : allowedHizbs.indexOf(segment.hizb);
  const hizbStep = (delta: number) => {
    const next = allowedHizbs[hizbPosition === -1 ? 0 : hizbPosition + delta];
    if (next !== undefined) update({ hizb: next });
  };
  const canStepBack = hizbPosition > 0;
  const canStepForward = allowedHizbs.length > 0 && hizbPosition < allowedHizbs.length - 1;

  const submit = async () => {
    const sections: RepetitionSectionInput[] = [];
    for (const item of segments) {
      const hizb = ahzab.find((entry) => entry.number === item.hizb);
      if (!hizb || !item.tester) return;
      sections.push({
        hizb_id: hizb.id,
        tester_user_id: item.tester.kind === 'user' ? supervisor.id : null,
        tester_student_id: item.tester.kind === 'student' ? item.tester.studentId : null,
        overall_rating: item.rating,
        remark: item.note.trim() || null,
        thumns: item.thumns.flatMap((thumn, position): RepetitionSectionInput['thumns'] => {
          const thoman = hizb.athman.find((entry) => entry.number === position + 1);
          if (!thoman) return [];
          if (thumn.state === 'good') return [{ thoman_id: thoman.id, result: 'good' }];
          if (thumn.state === 'bad') {
            return [
              {
                thoman_id: thoman.id,
                result: 'bad',
                mistakes_count: thumn.mistakes,
                note: thumn.note.trim() || null,
              },
            ];
          }
          return [];
        }),
      });
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(student, sections);
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'تعذّر حفظ التكرار');
      setSaving(false);
    }
  };

  return (
    <>
      <SheetHeader title="تسجيل التكرار" subtitle={`${studentName(student)} · الجلسة ${sessionId}`} onClose={onClose} />
      <SheetBody>
        <ChipRow inset={20}>
          {segments.map((item, at) => (
            <Chip
              key={item.key}
              label={`المقطع ${at + 1}`}
              selected={item.key === segment.key}
              onPress={() => setActiveIndex(at)}
            />
          ))}
          <Button label="مقطع جديد" icon="plus" variant="ghost" onPress={addSegment} testID="tikrar-add" />
        </ChipRow>

        {error ? <Banner icon="circleAlert" tone="danger" title="لم يُحفظ التكرار" text={error} testID="tikrar-error" /> : null}

        <FieldShell label="الحزب">
          <ValueStepper
            value={segment.hizb === null ? null : `الحزب ${segment.hizb}`}
            placeholder="اختر الحزب"
            verse={ahzab.find((item) => item.number === segment.hizb)?.start}
            hint="مما حفظه الطالب"
            onPrevious={canStepBack ? () => hizbStep(-1) : null}
            onNext={canStepForward ? () => hizbStep(1) : null}
            onPress={() => setPicking('hizb')}
            previousLabel="الحزب السابق"
            nextLabel="الحزب التالي"
            testID="tikrar-hizb"
          />
        </FieldShell>

        <SelectField
          label="المستظهر"
          helper="من استمع للتكرار ونقل النتيجة إليك"
          value={testerName ?? null}
          placeholder="اختر المستظهر"
          onPress={() => setPicking('tester')}
          testID="tikrar-tester"
        />

        <View style={styles.thumns}>
          <View style={styles.thumnsTop}>
            <Txt weight={500}>الأثمان</Txt>
            <Txt variant="bodyXs" color={theme.fgMuted}>
              {`صح ${count('good')} · خطأ ${count('bad')} · تخطّي ${count('skip')}`}
            </Txt>
          </View>
          {[0, 4].map((offset) => (
            <View key={offset} style={styles.thumnRow}>
              {segment.thumns.slice(offset, offset + 4).map((thumn, position) => (
                <ThumnCell
                  key={offset + position}
                  number={offset + position + 1}
                  thumn={thumn}
                  onPress={() => cycleThumn(offset + position)}
                />
              ))}
            </View>
          ))}
          <Txt variant="bodyXs" color={theme.fgMuted}>
            اضغط على الثمن لتغيير حالته: فارغ، صح، خطأ، تخطّي.
          </Txt>
        </View>

        {mistakes.map(({ thumn, position }) => (
          <View key={position} style={[styles.mistake, { backgroundColor: theme.subtle }]}>
            <View style={styles.mistakeTop}>
              <View style={styles.fill}>
                <Txt weight={600}>{`الثمن ${position + 1}`}</Txt>
                <Txt variant="bodyXs" color={theme.fgMuted}>
                  عدد الأخطاء
                </Txt>
              </View>
              <Counter
                value={thumn.mistakes}
                min={1}
                max={MAX_MISTAKES}
                onChange={(value) => updateThumn(position, { mistakes: value })}
                color={theme.dangerFg}
              />
            </View>
            <Field
              value={thumn.note}
              onChangeText={(note) => updateThumn(position, { note })}
              placeholder="ملاحظة (اختياري)، مثال: نسيان آية 12"
              accessibilityLabel={`ملاحظة الثمن ${position + 1}`}
              maxLength={500}
            />
          </View>
        ))}

        <RatingPicker value={segment.rating} onChange={(rating) => update({ rating })} />
        <NoteField
          key={segment.key}
          value={segment.note}
          onChange={(note) => update({ note })}
          placeholder="ملاحظات حول هذا المقطع..."
        />

        {segments.length > 1 ? (
          <Button label="حذف هذا المقطع" icon="trash" variant="dangerGhost" onPress={removeSegment} testID="tikrar-remove" />
        ) : null}
      </SheetBody>

      <SheetFooter>
        <Button
          label={
            saving
              ? 'جارٍ الحفظ...'
              : segments.length > 1
                ? `حفظ التكرار · ${counted(segments.length, { one: 'مقطع', two: 'مقطعان', few: 'مقاطع', many: 'مقطعًا' })}`
                : 'حفظ التكرار'
          }
          size="lg"
          loading={saving}
          disabled={!canSave}
          onPress={submit}
          testID="tikrar-save"
        />
      </SheetFooter>

      <PickerSheet
        visible={picking === 'hizb'}
        title="اختر الحزب"
        options={allowedHizbs.map((number) => ({ value: number, label: String(number) }))}
        columns={6}
        selected={segment.hizb}
        onSelect={(hizb) => update({ hizb })}
        onClose={() => setPicking(null)}
      />
      <PickerSheet
        visible={picking === 'tester'}
        title="اختر المستظهر"
        searchPlaceholder="ابحث بالاسم..."
        options={testerOptions}
        selected={testerValue}
        onSelect={selectTester}
        onClose={() => setPicking(null)}
      />
    </>
  );
}

const STATE_ICON: Record<Exclude<ThumnState, 'empty'>, IconName> = { good: 'check', bad: 'x', skip: 'minus' };

function ThumnCell({ number, thumn, onPress }: { number: number; thumn: ThumnEntry; onPress: () => void }) {
  const theme = useTheme();
  const { state } = thumn;
  const bad = state === 'bad';
  const color = bad ? theme.dangerFg : state === 'skip' ? theme.fgMuted : theme.foreground;
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.cell,
        state === 'empty'
          ? { backgroundColor: theme.background, borderColor: theme.border }
          : { backgroundColor: bad ? theme.subtle : theme.subtleStrong, borderColor: 'transparent' },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`الثمن ${number}`}
      accessibilityValue={{ text: STATE_LABEL[state] }}
      testID={`thumn-${number}`}>
      <Txt size={12} lh={14} weight={500} color={bad ? theme.dangerFg : theme.fgMuted} style={styles.cellNumber}>
        {number}
      </Txt>
      {state === 'empty' ? (
        <View style={[styles.emptyDot, { borderColor: theme.borderStrong }]} />
      ) : (
        <Icon name={STATE_ICON[state]} size={22} color={color} />
      )}
      {bad ? (
        <View style={[styles.cellCount, { backgroundColor: theme.background }]}>
          <Txt size={12} lh={16} weight={600} color={theme.dangerFg} align="center">
            {thumn.mistakes}
          </Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  thumns: {
    gap: 8,
  },
  thumnsTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  thumnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cell: {
    flex: 1,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  cellNumber: {
    position: 'absolute',
    top: 7,
    start: 9,
  },
  cellCount: {
    position: 'absolute',
    top: 5,
    end: 5,
    minWidth: 20,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 10,
  },
  emptyDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
  },
  mistake: {
    gap: 10,
    padding: 12,
    borderRadius: radius.lg,
  },
  mistakeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
