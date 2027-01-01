import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiGuardian, ApiStudentDetail } from '@/api/types';
import { BalanceCard } from '@/components/payments/balance-card';
import { DetailHeader, Screen } from '@/components/screen';
import { ConfirmSheet } from '@/components/sheets/confirm-sheet';
import { CountTiles } from '@/components/stat-tiles';
import { ActivityList } from '@/components/students/activity-list';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, InfoLine, SectionTitle } from '@/components/ui/card';
import { QuranProgress } from '@/components/ui/progress';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError } from '@/components/ui/state-view';
import { useToast } from '@/components/ui/toast';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { currentHizb, DIRECTION_LABEL, RATING_LABEL, slashDate, studentName } from '@/lib/labels';
import { managesStudents } from '@/lib/roles';
import { useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey, syncStore } from '@/sync/store';
import { useTheme } from '@/theme/use-theme';

/** A student's file: attendance, balance, progress, parents and latest records. */
export default function StudentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const studentId = Number(id);
  const router = useRouter();
  const theme = useTheme();
  const tablet = useIsTablet();
  const toast = useToast();
  const { ready, account, api } = useAuth();
  const [asking, setAsking] = useState<'archive' | 'restore' | null>(null);
  const [working, setWorking] = useState(false);
  const profile = useCached<ApiStudentDetail>(account && api ? cacheKey.student(account.id, studentId) : null, () =>
    api!.student(studentId),
  );

  // Coming back from editing or from a payment.
  const { reload } = profile;
  const seenFocus = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seenFocus.current) reload();
      seenFocus.current = true;
    }, [reload]),
  );

  if (!ready) return null;
  if (!account) return <Redirect href="/sign-in" />;

  const student = profile.data;
  if (!student) {
    return (
      <Screen header={<DetailHeader title="ملف الطالب" />}>
        {profile.loading ? (
          <SkeletonList hero rows={3} />
        ) : (
          <LoadError title="تعذّر تحميل الملف" message={profile.error} onRetry={profile.reload} />
        )}
      </Screen>
    );
  }

  const manages = managesStudents(account.user.role) && !student.is_deleted;
  const restores = student.is_deleted && account.user.role === 'admin';

  /** Archives or restores, as the open question says. Both need the server. */
  const confirm = async () => {
    if (!api || !asking) return;
    const archiving = asking === 'archive';
    setWorking(true);
    try {
      const result = archiving ? await api.archiveStudent(student.id) : await api.restoreStudent(student.id);
      syncStore.putCache(cacheKey.student(account.id, student.id), result);
      syncStore.refresh();
      setAsking(null);
      toast({ text: archiving ? `نُقل ${studentName(student)} إلى الأرشيف.` : `عاد ${studentName(student)} إلى قائمة الطلاب.` });
      if (archiving) {
        if (router.canGoBack()) router.back();
        else router.replace('/students');
      }
    } catch (error) {
      setAsking(null);
      toast({
        text:
          error instanceof ApiError && error.status !== 0
            ? error.message
            : archiving
              ? 'تحتاج الأرشفة إلى اتصال بالإنترنت.'
              : 'تحتاج الاستعادة إلى اتصال بالإنترنت.',
        tone: 'danger',
      });
    }
    setWorking(false);
  };
  const counts = student.attendance_by_status;
  const hizb = currentHizb(student.memorization);
  const openBalance = () => router.push({ pathname: '/balance/[id]', params: { id: student.id } });

  const attendance = (
    <Card style={styles.card}>
      <View style={styles.between}>
        <Txt variant="h5">الحضور</Txt>
        <View>
          <Txt variant="numLg" align="end">
            {student.attendance.percentage === null ? '—' : `${Math.round(student.attendance.percentage)}%`}
          </Txt>
          <Txt variant="bodyXs" color={theme.fgMuted} align="end">
            دون احتساب الغياب بعذر
          </Txt>
        </View>
      </View>
      <CountTiles
        items={[
          { label: 'حاضر', value: counts.present },
          { label: 'متأخر', value: counts.late_excused, color: theme.lateFg },
          { label: 'معذور', value: counts.excused, color: theme.excusedFg },
          { label: 'غائب', value: counts.absent, color: theme.absentFg },
          { label: 'مطرود', value: counts.kicked },
        ]}
      />
    </Card>
  );

  const balance = (
    <View style={styles.section}>
      <SectionTitle
        title="الرصيد"
        action={manages ? 'التفاصيل' : undefined}
        onAction={openBalance}
        testID="open-balance"
      />
      <BalanceCard
        credits={student.credits}
        monthlyFee={student.subscription.monthly_fee}
        paidUntil={student.subscription.paid_until}
        lastPayment={student.subscription.last_payment}
      />
    </View>
  );

  const progress = (
    <Card style={styles.card}>
      <Txt variant="h5">التقدّم في القرآن</Txt>
      <QuranProgress kind="hifdh" hizbs={student.memorization.total_hizbs} percent={student.memorization.percentage} />
      <QuranProgress kind="tikrar" hizbs={student.repetition.tested_hizbs} percent={student.repetition.percentage} />
      <InfoLine label="الاتجاه" value={DIRECTION_LABEL[student.memorization.direction]} />
      <InfoLine label="وصل إلى" value={hizb === null ? 'لم يبدأ بعد' : `الحزب ${hizb}`} />
      {student.rating ? <InfoLine label="آخر تقييم للحفظ" value={RATING_LABEL[student.rating]} /> : null}
    </Card>
  );

  const info = (
    <Card style={styles.card}>
      <Txt variant="h5">معلومات الطالب</Txt>
      <InfoLine label="النادي" value={student.club?.name ?? '—'} />
      <InfoLine label="الفئة" value={student.category?.name ?? '—'} />
      {student.group ? <InfoLine label="الفوج" value={student.group.name} /> : null}
      <InfoLine label="الجنس" value={student.profile.gender === 'male' ? 'ذكر' : 'أنثى'} />
      {student.profile.birthdate ? <InfoLine label="تاريخ الميلاد" value={slashDate(student.profile.birthdate)} /> : null}
      {student.subscription.insured_until ? (
        <InfoLine label="التأمين حتى" value={slashDate(student.subscription.insured_until)} />
      ) : (
        <InfoLine label="التأمين" value="غير مدفوع" />
      )}
      {student.profile.chronic_disease ? <InfoLine label="مرض مزمن" value={student.profile.chronic_disease} /> : null}
    </Card>
  );

  const guardians = (
    <View style={styles.section}>
      <SectionTitle title="ولي الأمر" />
      <GuardianCard relation="الأب" guardian={student.guardians.father} />
      <GuardianCard relation="الأم" guardian={student.guardians.mother} />
      {!student.guardians.father && !student.guardians.mother ? (
        <Txt color={theme.fgMuted}>لا توجد بيانات تواصل.</Txt>
      ) : null}
    </View>
  );

  const activity = (
    <View style={styles.section}>
      <SectionTitle title="آخر النشاط" />
      <Card style={styles.activity}>
        <ActivityList items={student.recent_activities} />
      </Card>
    </View>
  );

  return (
    <>
    <Screen
      header={
        <DetailHeader
          title={studentName(student)}
          subtitle={[`رقم ${student.id}`, student.category?.name].filter(Boolean).join(' · ')}
        />
      }
      onRefresh={profile.reload}
      refreshing={profile.loading}
      footer={
        manages ? (
          <>
            <Button label="دفعة جديدة" icon="plus" size="lg" onPress={openBalance} style={styles.fill} testID="new-payment" />
            <Button
              label="تعديل البيانات"
              icon="pencil"
              variant="outline"
              size="lg"
              onPress={() => router.push({ pathname: '/student-form', params: { id: student.id } })}
              style={styles.fill}
              testID="edit-student"
            />
          </>
        ) : undefined
      }>
      {student.is_deleted ? (
        <Banner
          icon="info"
          title="طالب مؤرشف"
          text={restores ? 'لا يظهر في قائمة الطلاب ولا في الحضور.' : 'لا يظهر في قائمة الطلاب ولا في الحضور. يستعيده المدير.'}
          action={restores ? 'استعادة' : undefined}
          onAction={() => setAsking('restore')}
          testID="archived-banner"
          actionTestID="restore-student"
        />
      ) : null}
      {tablet ? (
        <View style={styles.columns}>
          <View style={styles.column}>
            {attendance}
            {balance}
            {progress}
          </View>
          <View style={styles.column}>
            {info}
            {guardians}
            {activity}
          </View>
        </View>
      ) : (
        <>
          {manages ? balance : attendance}
          {manages ? attendance : balance}
          {progress}
          {guardians}
          {activity}
          {info}
        </>
      )}
      {student.is_deleted ? null : (
        <Button
          label="أرشفة الطالب"
          icon="trash"
          variant="dangerGhost"
          onPress={() => setAsking('archive')}
          testID="archive-student"
        />
      )}
    </Screen>
    <ConfirmSheet
      visible={asking === 'archive'}
      title="أرشفة الطالب؟"
      subtitle={studentName(student)}
      text="يخرج من قائمة الطلاب ومن كشوف الحضور، ويبقى كل ما سُجّل له من حضور وحفظ ومدفوعات. يستعيده المدير من الأرشيف."
      confirm="أرشفة"
      loading={working}
      onConfirm={confirm}
      onClose={() => setAsking(null)}
      testID="confirm-archive"
    />
    <ConfirmSheet
      visible={asking === 'restore'}
      title="استعادة الطالب؟"
      subtitle={studentName(student)}
      text="يعود إلى قائمة الطلاب وإلى كشوف حضور فئته."
      confirm="استعادة"
      danger={false}
      loading={working}
      onConfirm={confirm}
      onClose={() => setAsking(null)}
      testID="confirm-restore"
    />
    </>
  );
}

function GuardianCard({ relation, guardian }: { relation: string; guardian: ApiGuardian | null }) {
  if (!guardian) return null;
  const { name, job, phone } = guardian;
  return (
    <Card style={styles.card}>
      <InfoLine label={relation} value={name || 'دون اسم'} />
      {job ? <InfoLine label="الوظيفة" value={job} /> : null}
      {phone ? (
        <Button
          label={`اتصال · ⁦${phone}⁩`}
          icon="phone"
          variant="outline"
          onPress={() => void Linking.openURL(`tel:${phone}`)}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  section: {
    gap: 8,
  },
  card: {
    gap: 12,
  },
  activity: {
    paddingVertical: 6,
  },
  between: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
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
