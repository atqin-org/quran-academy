import { useState } from 'react';
import { View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiHizb, ApiSessionStudent, MemorizationInput, Rating } from '@/api/types';
import { Banner } from '@/components/ui/banner';
import { BottomSheet, SheetBody, SheetFooter, SheetHeader } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { FieldShell } from '@/components/ui/input';
import { ValueStepper } from '@/components/ui/stepper';
import { Txt } from '@/components/ui/txt';
import { useLastValue } from '@/hooks/use-last-value';
import { currentHizb, studentName } from '@/lib/labels';

import { NoteField } from './note-field';
import { OptionGrid } from './picker-sheet';
import { RatingPicker } from './rating-picker';

type HifdhSheetProps = {
  /** The student being graded; `null` closes the sheet. */
  student: ApiSessionStudent | null;
  sessionId: number;
  /** The 60 ahzab with their athman, for the pickers and their ids. */
  ahzab: ApiHizb[];
  onClose: () => void;
  /** Saves and closes; rejects with an `ApiError` the form shows. */
  onSave: (student: ApiSessionStudent, input: MemorizationInput) => Promise<void>;
};

/** A place in the Quran. The thumn is optional, as on the web. */
type Position = { hizb: number; thumn: number | null };

const THUMNS = [1, 2, 3, 4, 5, 6, 7, 8];

/** "تسجيل الحفظ": what a student memorized in this session. */
export function HifdhSheet({ student, ...rest }: HifdhSheetProps) {
  const shown = useLastValue(student);
  return (
    <BottomSheet visible={student !== null} onClose={rest.onClose}>
      {shown ? <HifdhForm key={shown.id} student={shown} {...rest} /> : null}
    </BottomSheet>
  );
}

/** One thumn further or back along the direction the student memorizes in. */
function step(position: Position, delta: 1 | -1, descending: boolean): Position | null {
  if (position.thumn === null) return { hizb: position.hizb, thumn: delta === 1 ? 1 : 8 };
  const thumn = position.thumn + delta;
  if (thumn >= 1 && thumn <= 8) return { hizb: position.hizb, thumn };
  const hizb = position.hizb + (descending ? -delta : delta);
  return hizb >= 1 && hizb <= 60 ? { hizb, thumn: delta === 1 ? 1 : 8 } : null;
}

type HifdhFormProps = Omit<HifdhSheetProps, 'student'> & { student: ApiSessionStudent };

function HifdhForm({ student, sessionId, ahzab, onClose, onSave }: HifdhFormProps) {
  const saved = student.attendance;
  const savedHizb = ahzab.find((item) => item.id === saved?.hizb_id);
  const descending = student.memorization.direction === 'descending';

  const [position, setPosition] = useState<Position | null>(
    savedHizb
      ? {
          hizb: savedHizb.number,
          thumn: savedHizb.athman.find((item) => item.id === saved?.thoman_id)?.number ?? null,
        }
      : null,
  );
  const [rating, setRating] = useState<Rating | null>(saved?.memorization_rating ?? null);
  const [remark, setRemark] = useState(saved?.memorization_remark ?? '');
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hizb = ahzab.find((item) => item.number === position?.hizb);
  const thoman = hizb?.athman.find((item) => item.number === position?.thumn);
  const reached = currentHizb(student.memorization);

  /** Where stepping starts when nothing is chosen yet: the hizb the student last reached. */
  const start: Position = { hizb: reached ?? (descending ? 60 : 1), thumn: 1 };
  const previous = position && step(position, -1, descending);
  const next = position ? step(position, 1, descending) : start;

  const submit = async () => {
    if (!hizb) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(student, {
        hizb_id: hizb.id,
        thoman_id: thoman?.id ?? null,
        rating,
        remark: remark.trim() || null,
      });
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'تعذّر حفظ التسجيل');
      setSaving(false);
    }
  };

  const label = position
    ? `الحزب ${position.hizb}${position.thumn === null ? '' : ` · الثمن ${position.thumn}`}`
    : null;

  return (
    <>
      <SheetHeader title="تسجيل الحفظ" subtitle={`${studentName(student)} · الجلسة ${sessionId}`} onClose={onClose} />
      <SheetBody>
        {error ? <Banner icon="circleAlert" tone="danger" title="لم يُحفظ التسجيل" text={error} testID="hifdh-error" /> : null}
        <FieldShell label="ما حفظه في هذه الحصة">
          <ValueStepper
            value={label}
            placeholder="اختر الحزب والثمن"
            verse={thoman?.start ?? hizb?.start}
            hint={reached === null ? 'لم يبدأ الحفظ بعد' : `وصل إلى الحزب ${reached}`}
            onPrevious={previous ? () => setPosition(previous) : null}
            onNext={next ? () => setPosition(next) : null}
            onPress={() => setPicking(true)}
            previousLabel="الثمن السابق"
            nextLabel="الثمن التالي"
            testID="hifdh-position"
          />
        </FieldShell>
        <RatingPicker value={rating} onChange={setRating} />
        <NoteField value={remark} onChange={setRemark} placeholder="اكتب ملاحظة قصيرة..." />
      </SheetBody>
      <SheetFooter>
        <Button
          label={saving ? 'جارٍ الحفظ...' : 'حفظ التسجيل'}
          size="lg"
          loading={saving}
          disabled={!hizb}
          onPress={submit}
          testID="hifdh-save"
        />
      </SheetFooter>

      <PositionSheet
        visible={picking}
        position={position}
        ahzab={ahzab}
        onChange={setPosition}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

type PositionSheetProps = {
  visible: boolean;
  position: Position | null;
  ahzab: ApiHizb[];
  onChange: (position: Position) => void;
  onClose: () => void;
};

function PositionSheet({ visible, position, ahzab, onChange, onClose }: PositionSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeightRatio={0.85}>
      <SheetHeader title="الحزب والثمن" subtitle="الثمن اختياري" onClose={onClose} />
      <SheetBody>
        <View style={{ gap: 8 }}>
          <Txt weight={500}>الحزب</Txt>
          <OptionGrid
            options={ahzab.map((item) => ({ value: item.number, label: String(item.number) }))}
            columns={6}
            selected={position?.hizb ?? null}
            onSelect={(hizb) => onChange({ hizb, thumn: null })}
          />
        </View>
      </SheetBody>
      <SheetFooter>
        <Txt weight={500}>الثمن</Txt>
        <OptionGrid
          options={THUMNS.map((value) => ({ value, label: String(value) }))}
          columns={8}
          selected={position?.thumn ?? null}
          onSelect={(thumn) => {
            if (!position) return;
            onChange({ ...position, thumn });
            onClose();
          }}
          idPrefix="thumn-option"
        />
        <Button label="تم" variant="secondary" size="lg" disabled={!position} onPress={onClose} testID="position-done" />
      </SheetFooter>
    </BottomSheet>
  );
}
