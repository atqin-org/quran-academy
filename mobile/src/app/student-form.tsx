import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiGroup, ApiGuardian, ApiStudentDetail, ApiStudentOptions, SocialStatus } from '@/api/types';
import { DetailHeader, Screen } from '@/components/screen';
import { ConfirmSheet } from '@/components/sheets/confirm-sheet';
import { PickerSheet } from '@/components/sheets/picker-sheet';
import {
  BLANK_DRAFT,
  checkStep,
  draftFrom,
  formatBirthdate,
  stepOf,
  toInput,
  type DraftErrors,
  type StudentDraft,
} from '@/components/students/student-draft';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, InfoLine } from '@/components/ui/card';
import { Segmented } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Field, FieldShell, SelectField } from '@/components/ui/input';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError, StateView } from '@/components/ui/state-view';
import { Steps } from '@/components/ui/steps';
import { CheckMark } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { DIRECTION_LABEL, money, studentName } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey, syncStore } from '@/sync/store';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const STEPS = ['الطالب', 'العائلة', 'البرنامج'];

const SOCIAL: { value: SocialStatus; label: string }[] = [
  { value: 'good', label: 'جيدة' },
  { value: 'mid', label: 'متوسطة' },
  { value: 'low', label: 'ضعيفة' },
];

/** Registers a student, or edits one when opened with an `id`. */
export default function StudentFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const studentId = id ? Number(id) : null;
  const { ready, account, api } = useAuth();
  const accountId = account && api ? account.id : null;
  const options = useCached<ApiStudentOptions>(accountId && cacheKey.studentOptions(accountId), () => api!.studentOptions());
  const student = useCached<ApiStudentDetail>(
    accountId && studentId ? cacheKey.student(accountId, studentId) : null,
    () => api!.student(studentId!),
  );

  if (!ready) return null;
  if (!account) return <Redirect href="/sign-in" />;

  // Edit what the server has now, not an older copy from the device.
  const waiting = studentId !== null && student.loading;
  if (!options.data || (studentId !== null && !student.data) || waiting) {
    const failed = options.error ?? student.error;
    return (
      <Screen header={<DetailHeader title={studentId ? 'تعديل بيانات الطالب' : 'طالب جديد'} />}>
        {failed && !waiting ? (
          <LoadError
            title="تعذّر فتح النموذج"
            message={failed}
            onRetry={() => {
              options.reload();
              student.reload();
            }}
          />
        ) : (
          <SkeletonList rows={6} />
        )}
      </Screen>
    );
  }

  return <StudentForm key={studentId ?? 'new'} options={options.data} student={studentId ? student.data : null} />;
}

type StudentFormProps = { options: ApiStudentOptions; student: ApiStudentDetail | null };

type Picking = 'social' | 'club' | 'category' | 'group' | null;

function StudentForm({ options, student }: StudentFormProps) {
  const router = useRouter();
  const theme = useTheme();
  const toast = useToast();
  const tablet = useIsTablet();
  const { account, api } = useAuth();
  const editing = student !== null;
  /** One page instead of steps: when editing, and on a tablet where everything fits. */
  const single = editing || tablet;

  const [initial] = useState<StudentDraft>(() =>
    student ? draftFrom(student) : { ...BLANK_DRAFT, club_id: options.clubs.length === 1 ? options.clubs[0].id : null },
  );
  const [draft, setDraft] = useState(initial);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [picking, setPicking] = useState<Picking>(null);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [created, setCreated] = useState<ApiStudentDetail | null>(null);

  const changed = created === null && JSON.stringify(draft) !== JSON.stringify(initial);

  const set = (patch: Partial<StudentDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key];
      return next;
    });
  };
  const setParent = (who: 'father' | 'mother', patch: Partial<Record<keyof ApiGuardian, string>>) => {
    setDraft((current) => ({ ...current, [who]: { ...current[who], ...patch } }));
    if (patch.phone !== undefined) setErrors((current) => ({ ...current, 'father.phone': undefined, 'mother.phone': undefined }));
  };

  const club = options.clubs.find((item) => item.id === draft.club_id);
  const categories = options.categories.filter(
    (item) => !club?.category_ids || club.category_ids.includes(item.id),
  );
  const category = options.categories.find((item) => item.id === draft.category_id);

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
  /** The user is limited to these groups of the class: the student must be in one of them. */
  const groupRequired = groups?.key === groupsKey && groups.restricted;
  const group = groupOptions.find((item) => item.id === draft.group_id);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/students'));
  const back = () => {
    if (!single && step > 0 && !created) setStep(step - 1);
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

  const save = async () => {
    const found = { ...checkStep(draft, 0), ...checkStep(draft, 1), ...checkStep(draft, 2) };
    if (groupRequired && !draft.group_id) found.group_id = 'اختر فوجًا من أفواجك';
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setStep(Math.min(...Object.keys(found).map(stepOf)));
      return;
    }
    if (!api || !account) return;
    setSaving(true);
    setFailure(null);
    setErrors({});
    try {
      const input = toInput(draft);
      const result = student ? await api.updateStudent(student.id, input) : await api.createStudent(input);
      syncStore.putCache(cacheKey.student(account.id, result.id), result);
      if (student) {
        toast({ text: `تم حفظ بيانات ${studentName(result)}.` });
        leave();
        return;
      }
      setCreated(result);
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.errors).length > 0) {
        const fields = Object.fromEntries(Object.entries(error.errors).map(([key, messages]) => [key, messages[0]]));
        setErrors(fields);
        setStep(Math.min(...Object.keys(fields).map(stepOf)));
        if (!student && fields.first_name && draft.first_name.trim()) setDuplicate(fields.first_name);
      } else {
        setFailure(
          error instanceof ApiError && error.status === 0
            ? 'يحتاج تسجيل الطالب إلى اتصال بالإنترنت، للتأكد من أنه غير مسجّل من قبل. بياناتك باقية هنا.'
            : error instanceof ApiError
              ? error.message
              : 'تعذّر حفظ البيانات',
        );
      }
    }
    setSaving(false);
  };

  const next = () => {
    const found = checkStep(draft, step);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep(step + 1);
  };

  if (created) {
    return (
      <Screen
        header={<DetailHeader title="طالب جديد" subtitle="اكتمل التسجيل" onBack={leave} />}
        footer={
          <>
            <Button
              label="عرض ملف الطالب"
              size="lg"
              style={styles.fill}
              onPress={() => router.replace({ pathname: '/student/[id]', params: { id: created.id } })}
              testID="open-created"
            />
            <Button
              label="طالب آخر"
              variant="outline"
              size="lg"
              style={styles.fill}
              onPress={() => {
                setCreated(null);
                setDraft(initial);
                setStep(0);
                setSaving(false);
              }}
              testID="add-another"
            />
          </>
        }>
        <StateView
          icon="circleCheck"
          title={`تم تسجيل ${studentName(created)}`}
          text={`يظهر في قائمة الحضور لفئة «${created.category?.name ?? ''}».`}
          testID="student-created"
        />
        <Card style={styles.card}>
          <InfoLine label="الفئة" value={created.category?.name ?? '—'} />
          <InfoLine
            label="الاشتراك الشهري"
            value={created.subscription.monthly_fee > 0 ? money(created.subscription.monthly_fee) : 'معفى'}
          />
          <InfoLine label="التأمين" value={created.subscription.insured_until ? 'مدفوع' : 'غير مدفوع'} />
          <InfoLine label="الوثائق" value="تُرفع من الموقع" />
        </Card>
      </Screen>
    );
  }

  const studentPart = (
    <Part title="بيانات الطالب" framed={single}>
      <View style={styles.pair}>
        <View style={styles.fill}>
          <Field
            label="الاسم"
            value={draft.first_name}
            onChangeText={(first_name) => set({ first_name })}
            error={errors.first_name}
            testID="first-name"
          />
        </View>
        <View style={styles.fill}>
          <Field
            label="اللقب"
            value={draft.last_name}
            onChangeText={(last_name) => set({ last_name })}
            error={errors.last_name}
            testID="last-name"
          />
        </View>
      </View>
      <FieldShell label="الجنس" error={errors.gender}>
        <Segmented
          options={[
            { value: 'male', label: 'ذكر' },
            { value: 'female', label: 'أنثى' },
          ]}
          value={(draft.gender ?? '') as 'male' | 'female'}
          onChange={(gender) => set({ gender })}
          testID="gender"
        />
      </FieldShell>
      <Field
        label="تاريخ الميلاد"
        icon="calendar"
        value={formatBirthdate(draft.birthdate)}
        onChangeText={(value) => set({ birthdate: value.replace(/\D/g, '').slice(0, 8) })}
        keyboardType="number-pad"
        inputMode="numeric"
        placeholder="يوم / شهر / سنة"
        error={errors.birthdate}
        testID="birthdate"
      />
      <SelectField
        label="الحالة الاجتماعية"
        value={SOCIAL.find((item) => item.value === draft.social_status)?.label ?? null}
        placeholder="اختر الحالة"
        error={errors.social_status}
        onPress={() => setPicking('social')}
        testID="social-status"
      />
      <FieldShell label="هل يعاني من مرض مزمن؟">
        <Segmented
          options={[
            { value: 'no', label: 'لا' },
            { value: 'yes', label: 'نعم' },
          ]}
          value={draft.hasDisease ? 'yes' : 'no'}
          onChange={(value) => set({ hasDisease: value === 'yes' })}
          testID="disease"
        />
      </FieldShell>
      {draft.hasDisease ? (
        <Field
          label="ما هو المرض؟"
          value={draft.chronic_disease ?? ''}
          onChangeText={(chronic_disease) => set({ chronic_disease })}
          error={errors.chronic_disease}
        />
      ) : null}
    </Part>
  );

  const familyPart = (
    <Part title="العائلة" framed={single}>
      {errors['father.phone'] && errors['father.phone'] === errors['mother.phone'] ? (
        <Banner icon="circleAlert" tone="danger" title="أكمل بيانات التواصل" text="أضف رقم هاتف واحدًا على الأقل للأب أو الأم." />
      ) : null}
      <ParentFields title="الأب" id="father" value={draft.father} error={errors['father.phone']} onChange={(patch) => setParent('father', patch)} />
      <ParentFields title="الأم" id="mother" value={draft.mother} error={errors['mother.phone']} onChange={(patch) => setParent('mother', patch)} />
      <Field
        label="الحالة العائلية"
        value={draft.family_status ?? ''}
        onChangeText={(family_status) => set({ family_status })}
        placeholder="ملاحظات إن وجدت"
        helper="اختياري"
      />
    </Part>
  );

  const programPart = (
    <Part title="البرنامج والاشتراك" framed={single}>
      <SelectField
        label="النادي"
        value={club?.name ?? null}
        disabled={options.clubs.length <= 1 && club !== undefined}
        error={errors.club_id}
        onPress={() => setPicking('club')}
        testID="club"
      />
      <SelectField
        label="الفئة"
        value={category?.name ?? null}
        placeholder="اختر الفئة"
        disabled={!club}
        error={errors.category_id}
        onPress={() => setPicking('category')}
        testID="category"
      />
      {groupOptions.length > 0 ? (
        <SelectField
          label="الفوج"
          helper={groupRequired ? undefined : 'اختياري'}
          value={group?.name ?? null}
          placeholder={groupRequired ? 'اختر الفوج' : 'دون فوج'}
          error={errors.group_id}
          onPress={() => setPicking('group')}
          testID="group"
        />
      ) : null}
      <FieldShell label="اتجاه الحفظ">
        <Segmented
          options={[
            { value: 'descending', label: DIRECTION_LABEL.descending },
            { value: 'ascending', label: DIRECTION_LABEL.ascending },
          ]}
          value={draft.memorization_direction}
          onChange={(memorization_direction) => set({ memorization_direction })}
          testID="direction"
        />
      </FieldShell>
      <Field
        label="الاشتراك الشهري"
        value={draft.subscription}
        onChangeText={(value) => set({ subscription: value.replace(/\D/g, '') })}
        keyboardType="number-pad"
        inputMode="numeric"
        suffix="د.ج"
        helper={Number(draft.subscription) === 0 && draft.subscription !== '' ? 'معفى: يحضر دون خصم من الرصيد.' : '0 يعني أن الطالب معفى.'}
        error={errors.subscription}
        testID="subscription"
      />
      {editing ? null : (
        <Pressable
          onPress={() => set({ insurance: !draft.insurance })}
          style={[styles.check, { backgroundColor: theme.subtle }]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: draft.insurance }}
          testID="insurance">
          <CheckMark on={draft.insurance}>
            <Icon name="check" size={14} color={theme.inverseForeground} strokeWidth={3} />
          </CheckMark>
          <Txt weight={500}>
            {options.insurance_fee ? `دُفع التأمين السنوي · ${money(options.insurance_fee)}` : 'دُفع التأمين السنوي'}
          </Txt>
        </Pressable>
      )}
      <Banner icon="fileText" title="الوثائق تُرفع من الموقع" text="شهادة الميلاد والصورة الشخصية تُضاف من ملف الطالب في الموقع." />
    </Part>
  );

  const parts = [studentPart, familyPart, programPart];

  return (
    <>
      <Screen
        header={
          <DetailHeader
            title={editing ? 'تعديل بيانات الطالب' : 'طالب جديد'}
            subtitle={editing ? studentName(student) : single ? club?.name : `الخطوة ${step + 1} من ${STEPS.length}`}
            onBack={back}
          />
        }
        footer={
          single ? (
            <>
              <Button
                label={saving ? 'جارٍ الحفظ...' : editing ? 'حفظ التعديلات' : 'تسجيل الطالب'}
                size="lg"
                loading={saving}
                disabled={editing && !changed}
                onPress={save}
                style={styles.main}
                testID="save-student"
              />
              <Button label="إلغاء" variant="outline" size="lg" disabled={saving} onPress={back} style={styles.fill} />
            </>
          ) : (
            <>
              {step > 0 ? (
                <Button label="السابق" variant="outline" size="lg" disabled={saving} onPress={back} style={styles.fill} testID="previous-step" />
              ) : null}
              <Button
                label={step < 2 ? `التالي: ${STEPS[step + 1]}` : saving ? 'جارٍ التسجيل...' : 'تسجيل الطالب'}
                size="lg"
                loading={saving}
                onPress={step < 2 ? next : save}
                style={styles.main}
                testID={step < 2 ? 'next-step' : 'save-student'}
              />
            </>
          )
        }>
        {failure ? <Banner icon="circleAlert" tone="danger" title="لم تُحفظ البيانات" text={failure} testID="student-error" /> : null}
        {single ? (
          tablet ? (
            <View style={styles.columns}>
              <View style={styles.column}>
                {studentPart}
                {programPart}
              </View>
              <View style={styles.column}>{familyPart}</View>
            </View>
          ) : (
            <>
              {studentPart}
              {familyPart}
              {programPart}
            </>
          )
        ) : (
          <>
            <Steps steps={STEPS} current={step} onSelect={setStep} />
            {parts[step]}
          </>
        )}
      </Screen>

      <PickerSheet
        visible={picking === 'social'}
        title="الحالة الاجتماعية"
        options={SOCIAL}
        selected={draft.social_status}
        onSelect={(social_status) => set({ social_status })}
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
          ...(groupRequired ? [] : [{ value: 0, label: 'دون فوج' }]),
          ...groupOptions.map((item) => ({ value: item.id, label: item.name, hint: `${item.students_count} طالب` })),
        ]}
        selected={draft.group_id ?? 0}
        onSelect={(value) => set({ group_id: value || null })}
        onClose={() => setPicking(null)}
      />

      <ConfirmSheet
        visible={duplicate !== null}
        title="هذا الطالب مسجّل"
        text={duplicate ?? ''}
        confirm="مراجعة الاسم وتاريخ الميلاد"
        cancel="الخروج دون تسجيل"
        danger={false}
        onConfirm={() => setDuplicate(null)}
        onClose={() => {
          setDuplicate(null);
          leave();
        }}
        testID="duplicate"
      />
      <ConfirmSheet
        visible={leaving}
        title="الخروج دون حفظ؟"
        text="لم تُحفظ البيانات التي كتبتها، وستضيع إن خرجت الآن."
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

function Part({ title, framed, children }: { title: string; framed: boolean; children: ReactNode }) {
  if (!framed) return <View style={styles.part}>{children}</View>;
  return (
    <Card style={styles.part}>
      <Txt variant="h5">{title}</Txt>
      {children}
    </Card>
  );
}

type ParentFieldsProps = {
  title: string;
  id: string;
  value: Record<keyof ApiGuardian, string>;
  error?: string;
  onChange: (patch: Partial<Record<keyof ApiGuardian, string>>) => void;
};

function ParentFields({ title, id, value, error, onChange }: ParentFieldsProps) {
  return (
    <View style={styles.parent}>
      <Field label={`اسم ${title}`} value={value.name} onChangeText={(name) => onChange({ name })} testID={`${id}-name`} />
      <View style={styles.pair}>
        <View style={styles.fill}>
          <Field label="الوظيفة" value={value.job} onChangeText={(job) => onChange({ job })} testID={`${id}-job`} />
        </View>
        <View style={styles.fill}>
          <Field
            label="رقم الهاتف"
            value={value.phone}
            onChangeText={(phone) => onChange({ phone: phone.replace(/\D/g, '').slice(0, 10) })}
            keyboardType="phone-pad"
            error={error}
            testID={`${id}-phone`}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  main: {
    flex: 2,
  },
  card: {
    gap: 8,
  },
  part: {
    gap: 16,
  },
  parent: {
    gap: 12,
  },
  pair: {
    flexDirection: 'row',
    gap: 12,
  },
  check: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  column: {
    flex: 1,
    gap: 16,
  },
});
