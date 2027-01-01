import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiGroup, ApiProgram, ApiStudentOptions, SessionInput } from '@/api/types';
import {
  BLANK_DRAFT,
  checkStep,
  DAYS,
  daysLabel,
  draftFrom,
  formatDate,
  formatTime,
  generateSessions,
  stepOf,
  toDate,
  toInput,
  type DraftErrors,
  type DraftSession,
  type ProgramDraft,
} from '@/components/programs/program-draft';
import { DetailHeader, Screen } from '@/components/screen';
import { SessionFormSheet } from '@/components/sessions/session-form-sheet';
import { ConfirmSheet } from '@/components/sheets/confirm-sheet';
import { PickerSheet } from '@/components/sheets/picker-sheet';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button, IconButton } from '@/components/ui/button';
import { Card, Group, InfoLine } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Field, FieldShell, SelectField } from '@/components/ui/input';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError } from '@/components/ui/state-view';
import { Steps } from '@/components/ui/steps';
import { SwitchMark } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { Txt } from '@/components/ui/txt';
import { sessionsCount, slashDate, weekday } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey, syncStore } from '@/sync/store';
import { useTheme } from '@/theme/use-theme';

const STEPS = ['المعلومات', 'الجدول', 'المراجعة'];

type Subject = { id: number; name: string };

/** Creates a program, or edits one when opened with an `id`. */
export default function ProgramFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const programId = id ? Number(id) : null;
  const { ready, account, api } = useAuth();
  const accountId = account && api ? account.id : null;
  const options = useCached<ApiStudentOptions>(accountId && cacheKey.studentOptions(accountId), () => api!.studentOptions());
  const subjects = useCached<Subject[]>(accountId && cacheKey.subjects(accountId), () => api!.subjects());
  const program = useCached<ApiProgram>(
    accountId && programId ? cacheKey.program(accountId, programId) : null,
    () => api!.program(programId!),
  );

  if (!ready) return null;
  if (!account) return <Redirect href="/sign-in" />;

  // Edit what the server has now, not an older copy from the device.
  const waiting = programId !== null && program.loading;
  if (!options.data || !subjects.data || (programId !== null && !program.data) || waiting) {
    const failed = options.error ?? subjects.error ?? program.error;
    return (
      <Screen header={<DetailHeader title={programId ? 'تعديل البرنامج' : 'برنامج جديد'} />}>
        {failed && !waiting ? (
          <LoadError
            title="تعذّر فتح النموذج"
            message={failed}
            onRetry={() => {
              options.reload();
              subjects.reload();
              program.reload();
            }}
          />
        ) : (
          <SkeletonList rows={6} />
        )}
      </Screen>
    );
  }

  return (
    <ProgramForm
      key={programId ?? 'new'}
      options={options.data}
      subjects={subjects.data}
      program={programId ? program.data : null}
    />
  );
}

type ProgramFormProps = { options: ApiStudentOptions; subjects: Subject[]; program: ApiProgram | null };

type Picking = 'subject' | 'club' | 'category' | 'group' | null;

/** What the planned sessions were generated from; they are generated again only when it changes. */
const scheduleKey = (draft: ProgramDraft) => `${draft.start}|${draft.end}|${[...draft.days].sort().join(',')}`;

function ProgramForm({ options, subjects, program }: ProgramFormProps) {
  const router = useRouter();
  const theme = useTheme();
  const toast = useToast();
  const { account, api } = useAuth();
  const editing = program !== null;

  const [initial] = useState<ProgramDraft>(() =>
    program
      ? draftFrom(program)
      : {
          ...BLANK_DRAFT,
          subject_id: subjects.length === 1 ? subjects[0].id : null,
          club_id: options.clubs.length === 1 ? options.clubs[0].id : null,
        },
  );
  const [draft, setDraft] = useState(initial);
  const [generatedFor, setGeneratedFor] = useState(() => (program ? scheduleKey(initial) : ''));
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [picking, setPicking] = useState<Picking>(null);
  const [timing, setTiming] = useState<DraftSession | null>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const changed = JSON.stringify(draft) !== JSON.stringify(initial);

  const set = (patch: Partial<ProgramDraft>, cleared: string[] = Object.keys(patch)) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of cleared) delete next[key];
      return next;
    });
  };

  const club = options.clubs.find((item) => item.id === draft.club_id);
  const categories = options.categories.filter((item) => !club?.category_ids || club.category_ids.includes(item.id));
  const category = options.categories.find((item) => item.id === draft.category_id);
  const subject = subjects.find((item) => item.id === draft.subject_id);

  const [groups, setGroups] = useState<{ key: string; items: ApiGroup[]; restricted: boolean } | null>(null);
  const groupsKey = draft.club_id && draft.category_id ? `${draft.club_id}|${draft.category_id}` : null;
  useEffect(() => {
    if (!groupsKey || !api) return;
    let active = true;
    const [clubId, categoryId] = groupsKey.split('|').map(Number);
    api.groups(clubId, categoryId).then(
      (choices) => {
        if (active) setGroups({ key: groupsKey, ...choices });
      },
      () => {},
    );
    return () => {
      active = false;
    };
    // The API object is new on every render; the class decides when to load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupsKey]);
  const groupOptions = groups && groups.key === groupsKey ? groups.items : [];
  /** The user is limited to these groups of the class: the program must be for one of them. */
  const groupRequired = groups?.key === groupsKey && groups.restricted;
  const group = groupOptions.find((item) => item.id === draft.group_id) ?? (draft.group_id ? program?.group : null);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/programs'));
  const back = () => {
    if (step > 0) setStep(step - 1);
    else if (changed) setLeaving(true);
    else leave();
  };
  const onHardwareBack = useEffectEvent(() => {
    back();
    return true;
  });
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => onHardwareBack());
    return () => subscription.remove();
  }, []);

  /** The draft with its sessions brought in line with the schedule, when the schedule changed. */
  const planned = (): ProgramDraft => {
    const key = scheduleKey(draft);
    if (key === generatedFor) return draft;
    const next = { ...draft, sessions: generateSessions(draft) };
    setDraft(next);
    setGeneratedFor(key);
    return next;
  };

  /** The form's own checks, plus the group a user limited to some groups must choose. */
  const check = (checked: ProgramDraft, index: number) => {
    const found = checkStep(checked, index);
    if (index === 0 && groupRequired && !checked.group_id) found.group_id = 'اختر فوجًا من أفواجك';
    return found;
  };

  const goTo = (target: number) => {
    for (let index = 0; index < target; index += 1) {
      const found = check(draft, index);
      if (Object.keys(found).length > 0) {
        setErrors(found);
        setStep(index);
        return;
      }
    }
    setErrors({});
    if (target === 2) planned();
    setStep(target);
  };

  const save = async () => {
    const current = planned();
    const found = { ...check(current, 0), ...check(current, 1), ...check(current, 2) };
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setStep(Math.min(...Object.keys(found).map(stepOf)));
      return;
    }
    if (!api || !account) return;
    setSaving(true);
    setFailure(null);
    try {
      const input = toInput(current);
      const result = program ? await api.updateProgram(program.id, input) : await api.createProgram(input);
      syncStore.putCache(cacheKey.program(account.id, result.id), result);
      syncStore.refresh();
      toast({ text: program ? `حُفظ برنامج ${result.name}.` : `أُنشئ برنامج ${result.name} · ${sessionsCount(result.sessions?.length ?? 0)}.` });
      if (program) leave();
      else router.replace({ pathname: '/program/[id]', params: { id: result.id } });
      return;
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.errors).length > 0) {
        const fields = Object.fromEntries(Object.entries(error.errors).map(([key, messages]) => [key, messages[0]]));
        setErrors(fields);
        setStep(Math.min(...Object.keys(fields).map(stepOf)));
        setFailure(Object.values(fields)[0]);
      } else {
        setFailure(
          error instanceof ApiError && error.status === 0
            ? 'يحتاج حفظ البرنامج إلى اتصال بالإنترنت. ما كتبته باقٍ هنا.'
            : error instanceof ApiError
              ? error.message
              : 'تعذّر حفظ البرنامج',
        );
      }
    }
    setSaving(false);
  };

  const patchSession = (date: string, patch: Partial<DraftSession>) =>
    set({ sessions: draft.sessions.map((session) => (session.date === date ? { ...session, ...patch } : session)) }, ['sessions']);

  const addSession = (input: SessionInput) => {
    if (draft.sessions.some((session) => session.date === input.session_date)) {
      throw new Error('توجد حصة بالفعل في هذا التاريخ.');
    }
    const session: DraftSession = {
      date: input.session_date,
      start: input.start_time,
      end: input.end_time,
      enabled: true,
      existing: false,
      locked: false,
    };
    set({ sessions: [...draft.sessions, session].sort((a, b) => a.date.localeCompare(b.date)) }, ['sessions']);
    setAdding(false);
  };

  const enabledCount = draft.sessions.filter((session) => session.enabled).length;

  const infoPart = (
    <View style={styles.part}>
      <Field
        label="اسم البرنامج"
        value={draft.name}
        onChangeText={(name) => set({ name })}
        placeholder="مثال: برنامج الشتاء"
        error={errors.name}
        testID="program-name"
      />
      <SelectField
        label="المادة"
        value={subject?.name ?? null}
        placeholder="اختر المادة"
        error={errors.subject_id}
        onPress={() => setPicking('subject')}
        testID="program-subject"
      />
      <SelectField
        label="النادي"
        value={club?.name ?? null}
        placeholder="اختر النادي"
        error={errors.club_id}
        onPress={() => setPicking('club')}
        testID="program-club"
      />
      <SelectField
        label="الفئة"
        value={category?.name ?? null}
        placeholder="اختر الفئة"
        disabled={!draft.club_id}
        error={errors.category_id}
        onPress={() => setPicking('category')}
        testID="program-category"
      />
      {groupOptions.length > 0 || draft.group_id ? (
        <SelectField
          label={groupRequired ? 'الفوج' : 'الفوج (اختياري)'}
          value={group ? group.name : groupRequired ? null : 'جميع الطلاب'}
          placeholder="اختر الفوج"
          helper={groupRequired ? undefined : 'اترك «جميع الطلاب» ليشمل البرنامج كل طلاب الفئة.'}
          error={errors.group_id}
          onPress={() => setPicking('group')}
          testID="program-group"
        />
      ) : null}
    </View>
  );

  const schedulePart = (
    <View style={styles.part}>
      <View style={styles.pair}>
        <View style={styles.fill}>
          <Field
            label="تاريخ البداية"
            icon="calendar"
            value={formatDate(draft.start)}
            onChangeText={(value) => set({ start: value.replace(/\D/g, '').slice(0, 8) }, ['start_date'])}
            keyboardType="number-pad"
            inputMode="numeric"
            placeholder="يوم / شهر / سنة"
            error={errors.start_date}
            testID="program-start"
          />
        </View>
        <View style={styles.fill}>
          <Field
            label="تاريخ النهاية"
            icon="calendar"
            value={formatDate(draft.end)}
            onChangeText={(value) => set({ end: value.replace(/\D/g, '').slice(0, 8) }, ['end_date'])}
            keyboardType="number-pad"
            inputMode="numeric"
            placeholder="يوم / شهر / سنة"
            error={errors.end_date}
            testID="program-end"
          />
        </View>
      </View>
      <FieldShell label="أيام الحصص" error={errors.days_of_week}>
        <View style={styles.days}>
          {DAYS.map((day) => {
            const selected = draft.days.includes(day.value);
            return (
              <Chip
                key={day.value}
                label={day.label}
                selected={selected}
                onPress={() =>
                  set({ days: selected ? draft.days.filter((item) => item !== day.value) : [...draft.days, day.value] }, ['days_of_week'])
                }
                testID={`day-${day.value}`}
              />
            );
          })}
        </View>
      </FieldShell>
      <View style={styles.pair}>
        <View style={styles.fill}>
          <Field
            label="تبدأ الحصة"
            icon="clock"
            value={formatTime(draft.startTime)}
            onChangeText={(value) => set({ startTime: value.replace(/\D/g, '').slice(0, 4) }, ['start_time'])}
            keyboardType="number-pad"
            inputMode="numeric"
            placeholder="08:00"
            error={errors.start_time}
            testID="program-start-time"
          />
        </View>
        <View style={styles.fill}>
          <Field
            label="تنتهي"
            icon="clock"
            value={formatTime(draft.endTime)}
            onChangeText={(value) => set({ endTime: value.replace(/\D/g, '').slice(0, 4) }, ['end_time'])}
            keyboardType="number-pad"
            inputMode="numeric"
            placeholder="10:00"
            error={errors.end_time}
            testID="program-end-time"
          />
        </View>
      </View>
      <Txt variant="bodyXs" color={theme.fgMuted}>
        {editing
          ? 'الوقت يُطبَّق على الحصص الجديدة فقط. وقت كل حصة يُعدَّل في الخطوة التالية.'
          : 'تُنشأ حصة في كل يوم مختار بين التاريخين. يمكنك حذف حصة أو تغيير وقتها في الخطوة التالية.'}
      </Txt>
    </View>
  );

  const reviewPart = (
    <View style={styles.part}>
      <Card style={styles.summary}>
        <InfoLine label="البرنامج" value={draft.name.trim() || '—'} />
        <InfoLine label="المادة" value={subject?.name ?? '—'} />
        <InfoLine label="الطلاب" value={[category?.name, group ? `الفوج ${group.name}` : null].filter(Boolean).join(' · ') || '—'} />
        <InfoLine
          label="المدة"
          value={toDate(draft.start) && toDate(draft.end) ? `${formatDate(draft.start)} إلى ${formatDate(draft.end)}` : '—'}
        />
        <InfoLine label="الأيام" value={daysLabel(draft.days) || '—'} />
      </Card>

      <View style={styles.between}>
        <View style={styles.fill}>
          <Txt variant="h4">الحصص</Txt>
          <Txt variant="bodyXs" color={errors.sessions ? theme.dangerFg : theme.fgMuted} testID="sessions-count">
            {errors.sessions ?? `${sessionsCount(enabledCount)} · أوقف حصة لحذفها، أو عدّل وقتها`}
          </Txt>
        </View>
        <Button label="إضافة حصة" icon="plus" variant="outline" size="sm" onPress={() => setAdding(true)} testID="add-planned-session" />
      </View>

      {draft.sessions.length > 0 ? (
        <Group>
          {draft.sessions.map((session) => (
            <View key={session.date} style={styles.session} testID={`planned-${session.date}`}>
              <View style={[styles.fill, !session.enabled && styles.off]}>
                <Txt weight={500}>{`${weekday(session.date)} ${slashDate(session.date)}`}</Txt>
                <Txt variant="bodyXs" color={theme.fgMuted}>
                  {session.start ? (session.end ? `${session.start} إلى ${session.end}` : session.start) : 'دون وقت محدّد'}
                </Txt>
              </View>
              {session.locked ? <Badge label="مسجّلة" /> : null}
              <IconButton
                icon="clock"
                label="تعديل الوقت"
                variant="ghost"
                size="sm"
                onPress={() => setTiming(session)}
                testID={`time-${session.date}`}
              />
              {session.locked ? null : (
                <Pressable
                  onPress={() => patchSession(session.date, { enabled: !session.enabled })}
                  hitSlop={10}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: session.enabled }}
                  accessibilityLabel={`حصة ${slashDate(session.date)}`}
                  testID={`toggle-${session.date}`}>
                  <SwitchMark on={session.enabled} />
                </Pressable>
              )}
            </View>
          ))}
        </Group>
      ) : (
        <Txt color={theme.fgMuted}>لا توجد حصص في هذه المدة. غيّر الأيام أو التاريخين، أو أضف حصة.</Txt>
      )}
      {draft.sessions.some((session) => session.locked) ? (
        <Txt variant="bodyXs" color={theme.fgMuted}>
          الحصص «المسجّلة» فيها حضور أو اكتملت، فتبقى في البرنامج دائمًا.
        </Txt>
      ) : null}
    </View>
  );

  const parts = [infoPart, schedulePart, reviewPart];
  const last = step === STEPS.length - 1;

  return (
    <>
      <Screen
        header={
          <DetailHeader
            title={editing ? 'تعديل البرنامج' : 'برنامج جديد'}
            subtitle={`الخطوة ${step + 1} من ${STEPS.length}${editing ? ` · ${program.name}` : ''}`}
            onBack={back}
          />
        }
        footer={
          <>
            {step > 0 ? (
              <Button label="السابق" variant="outline" size="lg" disabled={saving} onPress={back} style={styles.fill} testID="previous-step" />
            ) : null}
            <Button
              label={!last ? `التالي: ${STEPS[step + 1]}` : saving ? 'جارٍ الحفظ...' : editing ? 'حفظ التعديلات' : 'إنشاء البرنامج'}
              size="lg"
              loading={saving}
              onPress={last ? save : () => goTo(step + 1)}
              style={styles.main}
              testID={last ? 'save-program' : 'next-step'}
            />
          </>
        }>
        {failure ? <Banner icon="circleAlert" tone="danger" title="لم يُحفظ البرنامج" text={failure} testID="program-error" /> : null}
        <Steps steps={STEPS} current={step} onSelect={goTo} />
        {parts[step]}
      </Screen>

      <PickerSheet
        visible={picking === 'subject'}
        title="اختر المادة"
        options={subjects.map((item) => ({ value: item.id, label: item.name }))}
        selected={draft.subject_id}
        onSelect={(subject_id) => set({ subject_id })}
        onClose={() => setPicking(null)}
      />
      <PickerSheet
        visible={picking === 'club'}
        title="اختر النادي"
        options={options.clubs.map((item) => ({ value: item.id, label: item.name }))}
        selected={draft.club_id}
        onSelect={(club_id) => {
          const allowed = options.clubs.find((item) => item.id === club_id)?.category_ids;
          const keep = !allowed || (draft.category_id !== null && allowed.includes(draft.category_id));
          set({ club_id, group_id: null, ...(keep ? null : { category_id: null }) });
        }}
        onClose={() => setPicking(null)}
      />
      <PickerSheet
        visible={picking === 'category'}
        title="اختر الفئة"
        options={categories.map((item) => ({
          value: item.id,
          label: item.name,
          hint: item.gender === 'male' ? 'ذكور' : item.gender === 'female' ? 'إناث' : undefined,
        }))}
        selected={draft.category_id}
        onSelect={(category_id) => set({ category_id, group_id: null })}
        onClose={() => setPicking(null)}
      />
      <PickerSheet
        visible={picking === 'group'}
        title="اختر الفوج"
        options={[
          ...(groupRequired ? [] : [{ value: 0, label: 'جميع الطلاب' }]),
          ...groupOptions.map((item) => ({ value: item.id, label: item.name, hint: `${item.students_count} طالب` })),
        ]}
        selected={draft.group_id ?? 0}
        onSelect={(value) => set({ group_id: value || null })}
        onClose={() => setPicking(null)}
      />

      <SessionFormSheet
        visible={timing !== null}
        title="وقت الحصة"
        subtitle={timing ? `${weekday(timing.date)} ${slashDate(timing.date)}` : undefined}
        submit="حفظ الوقت"
        initial={timing ? { session_date: timing.date, start_time: timing.start, end_time: timing.end } : undefined}
        dateLocked
        onSubmit={(input) => {
          patchSession(input.session_date, { start: input.start_time, end: input.end_time });
          setTiming(null);
        }}
        onClose={() => setTiming(null)}
      />
      <SessionFormSheet
        visible={adding}
        title="إضافة حصة"
        subtitle="حصة خارج أيام البرنامج"
        submit="إضافة الحصة"
        initial={{ start_time: formatTime(draft.startTime), end_time: formatTime(draft.endTime) }}
        onSubmit={addSession}
        onClose={() => setAdding(false)}
      />

      <ConfirmSheet
        visible={leaving}
        title="الخروج دون حفظ؟"
        text="لم يُحفظ ما كتبته، وسيضيع إن خرجت الآن."
        confirm="خروج دون حفظ"
        cancel="متابعة الكتابة"
        onConfirm={() => {
          setLeaving(false);
          leave();
        }}
        onClose={() => setLeaving(false)}
        testID="leave-form"
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  main: {
    flex: 2,
  },
  part: {
    gap: 16,
  },
  pair: {
    flexDirection: 'row',
    gap: 12,
  },
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summary: {
    gap: 10,
  },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  session: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  off: {
    opacity: 0.45,
  },
});
