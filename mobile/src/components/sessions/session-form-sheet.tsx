import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { SessionInput } from '@/api/types';
import {
  dateDigits,
  formatDate,
  formatTime,
  timeDigits,
  timeError,
  toDate,
  toTime,
} from '@/components/programs/program-draft';
import { Banner } from '@/components/ui/banner';
import { BottomSheet, SheetBody, SheetFooter, SheetHeader } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/input';

type SessionFormSheetProps = {
  visible: boolean;
  title: string;
  subtitle?: string;
  submit: string;
  /** What the fields start with. */
  initial?: Partial<SessionInput>;
  /** Only the times can be changed, e.g. for a day of a program being planned. */
  dateLocked?: boolean;
  /** Rejects with the message to show. */
  onSubmit: (input: SessionInput) => Promise<void> | void;
  onClose: () => void;
};

/** Date, start and end of one session. */
export function SessionFormSheet({ visible, ...rest }: SessionFormSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={rest.onClose} dialogWidth={460}>
      {/* A fresh form each time it opens. */}
      {visible ? <SessionForm {...rest} /> : null}
    </BottomSheet>
  );
}

function SessionForm({ title, subtitle, submit, initial, dateLocked = false, onSubmit, onClose }: Omit<SessionFormSheetProps, 'visible'>) {
  const [date, setDate] = useState(() => dateDigits(initial?.session_date));
  const [start, setStart] = useState(() => timeDigits(initial?.start_time));
  const [end, setEnd] = useState(() => timeDigits(initial?.end_time));
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const iso = toDate(date);
  const errors = {
    date: iso ? undefined : 'اكتب اليوم ثم الشهر ثم السنة',
    start: timeError(start),
    end: timeError(end),
  };

  const save = async () => {
    setChecked(true);
    if (!iso || errors.start || errors.end) return;
    setSaving(true);
    setFailure(null);
    try {
      await onSubmit({ session_date: iso, start_time: toTime(start), end_time: toTime(end) });
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'تعذّر الحفظ');
      setSaving(false);
    }
  };

  return (
    <>
      <SheetHeader title={title} subtitle={subtitle} onClose={onClose} />
      <SheetBody>
        {failure ? <Banner icon="circleAlert" tone="danger" title="لم يُحفظ" text={failure} testID="session-form-error" /> : null}
        <Field
          label="تاريخ الحصة"
          icon="calendar"
          value={formatDate(date)}
          onChangeText={(value) => setDate(value.replace(/\D/g, '').slice(0, 8))}
          keyboardType="number-pad"
          inputMode="numeric"
          placeholder="يوم / شهر / سنة"
          editable={!dateLocked}
          error={checked ? errors.date : undefined}
          testID="session-date"
        />
        <View style={styles.pair}>
          <View style={styles.fill}>
            <Field
              label="من"
              icon="clock"
              value={formatTime(start)}
              onChangeText={(value) => setStart(value.replace(/\D/g, '').slice(0, 4))}
              keyboardType="number-pad"
              inputMode="numeric"
              placeholder="08:00"
              error={checked ? errors.start : undefined}
              testID="session-start"
            />
          </View>
          <View style={styles.fill}>
            <Field
              label="إلى"
              icon="clock"
              value={formatTime(end)}
              onChangeText={(value) => setEnd(value.replace(/\D/g, '').slice(0, 4))}
              keyboardType="number-pad"
              inputMode="numeric"
              placeholder="10:00"
              error={checked ? errors.end : undefined}
              testID="session-end"
            />
          </View>
        </View>
      </SheetBody>
      <SheetFooter>
        <Button label={submit} size="lg" loading={saving} onPress={save} testID="session-form-save" />
        <Button label="إلغاء" variant="secondary" size="lg" disabled={saving} onPress={onClose} />
      </SheetFooter>
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  pair: {
    flexDirection: 'row',
    gap: 12,
  },
});
