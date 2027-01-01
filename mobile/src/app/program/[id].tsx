import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiProgram, ApiSession, SessionInput } from '@/api/types';
import { daysLabel, programPeriod } from '@/components/programs/program-draft';
import { DetailHeader, Screen } from '@/components/screen';
import { SessionRow } from '@/components/sessions/session-cards';
import { SessionFormSheet } from '@/components/sessions/session-form-sheet';
import { ConfirmSheet } from '@/components/sheets/confirm-sheet';
import { Button } from '@/components/ui/button';
import { Card, InfoLine, SectionTitle } from '@/components/ui/card';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError, StateView } from '@/components/ui/state-view';
import { useToast } from '@/components/ui/toast';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { deviceClock, deviceDate, sessionPhases, sessionsCount, sessionStart, slashDate, weekday } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey, syncStore } from '@/sync/store';
import { useTheme } from '@/theme/use-theme';

/** Past sessions shown before "عرض الكل". */
const PREVIEW = 5;

/** One program: what it is, its sessions, and the ways to change it. */
export default function ProgramScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const programId = Number(id);
  const router = useRouter();
  const theme = useTheme();
  const toast = useToast();
  const tablet = useIsTablet();
  const { ready, account, api } = useAuth();
  const accountId = account && api ? account.id : null;
  const detail = useCached<ApiProgram>(accountId && cacheKey.program(accountId, programId), () => api!.program(programId));
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [working, setWorking] = useState(false);
  const [allPast, setAllPast] = useState(false);

  // Coming back from editing the program or from one of its sessions.
  const { reload } = detail;
  const seenFocus = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seenFocus.current) reload();
      seenFocus.current = true;
    }, [reload]),
  );

  if (!ready) return null;
  if (!account || !api) return <Redirect href="/sign-in" />;

  const program = detail.data;
  if (!program) {
    return (
      <Screen header={<DetailHeader title="البرنامج" />}>
        {detail.loading ? (
          <SkeletonList hero rows={4} />
        ) : (
          <LoadError title="تعذّر فتح البرنامج" message={detail.error} onRetry={detail.reload} />
        )}
      </Screen>
    );
  }

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/programs'));
  // A user limited to some groups sees a whole-class program but cannot change it (`api_version` 6).
  const canManage = program.can_manage !== false;
  const sessions = (program.sessions ?? []).filter((session) => session.status !== 'canceled');
  const canceled = (program.sessions ?? []).length - sessions.length;
  const phases = sessionPhases(sessions, deviceClock());
  const phaseOf = (session: ApiSession) => phases.get(session.id) ?? 'upcoming';
  const byStart = (a: ApiSession, b: ApiSession) => sessionStart(a) - sessionStart(b) || a.id - b.id;
  const coming = sessions.filter((session) => phaseOf(session) !== 'past').sort(byStart);
  const past = sessions.filter((session) => phaseOf(session) === 'past').sort((a, b) => byStart(b, a));
  const period = programPeriod(program);

  const open = (session: ApiSession) =>
    router.push({ pathname: phaseOf(session) === 'past' ? '/record/[id]' : '/session/[id]', params: { id: session.id } });

  const rows = (list: ApiSession[]) =>
    list.map((session) => (
      <SessionRow
        key={session.id}
        session={session}
        phase={phaseOf(session)}
        recorded={session.attendance_count ?? 0}
        showProgram={false}
        onPress={() => open(session)}
      />
    ));

  const addSession = async (input: SessionInput) => {
    let session: ApiSession;
    try {
      session = await api.addSession(program.id, input);
    } catch (error) {
      throw new Error(
        error instanceof ApiError
          ? error.status === 0
            ? 'تحتاج إضافة حصة إلى اتصال بالإنترنت.'
            : error.message
          : 'تعذّر حفظ الحصة',
      );
    }
    setAdding(false);
    syncStore.refresh();
    toast({ text: `أُضيفت حصة ${weekday(session.session_date)} ${slashDate(session.session_date)}.` });
  };

  const remove = async () => {
    setWorking(true);
    try {
      await api.deleteProgram(program.id);
      setDeleting(false);
      toast({ text: `حُذف برنامج ${program.name}.` });
      // The lists behind this screen load again when they come back into view.
      leave();
      syncStore.removeCache(cacheKey.program(account.id, program.id));
    } catch (error) {
      setDeleting(false);
      toast({
        text: error instanceof ApiError && error.status !== 0 ? error.message : 'يحتاج حذف البرنامج إلى اتصال بالإنترنت.',
        tone: 'danger',
      });
    }
    setWorking(false);
  };

  const info = (
    <Card style={styles.card}>
      <Txt variant="h5">معلومات البرنامج</Txt>
      {program.subject ? <InfoLine label="المادة" value={program.subject.name} /> : null}
      <InfoLine label="النادي" value={program.club?.name ?? '—'} />
      <InfoLine label="الفئة" value={program.category?.name ?? '—'} />
      <InfoLine label="الطلاب" value={program.group ? `الفوج ${program.group.name}` : 'جميع طلاب الفئة'} />
      {period ? <InfoLine label="المدة" value={period} /> : null}
      {program.days_of_week?.length ? <InfoLine label="الأيام" value={daysLabel(program.days_of_week)} /> : null}
      <InfoLine label="الحصص" value={sessionsCount(sessions.length)} />
      {canceled > 0 ? <InfoLine label="الملغاة" value={sessionsCount(canceled)} /> : null}
    </Card>
  );

  const comingList = (
    <View style={styles.section}>
      <SectionTitle title="الحصص القادمة" />
      {coming.length > 0 ? (
        rows(coming)
      ) : (
        <Txt color={theme.fgMuted}>لا توجد حصص قادمة. أضف حصة استثنائية أو مدّد البرنامج من «تعديل».</Txt>
      )}
    </View>
  );

  const pastList =
    past.length > 0 ? (
      <View style={styles.section}>
        <SectionTitle
          title="الحصص السابقة"
          action={past.length > PREVIEW ? (allPast ? 'عرض أقل' : `عرض الكل (${past.length})`) : undefined}
          onAction={() => setAllPast(!allPast)}
          testID="toggle-past"
        />
        {rows(allPast ? past : past.slice(0, PREVIEW))}
      </View>
    ) : null;

  return (
    <>
      <Screen
        header={<DetailHeader title={program.name} subtitle={[program.category?.name, program.club?.name].filter(Boolean).join(' · ')} />}
        onRefresh={detail.reload}
        refreshing={detail.loading}
        footer={
          canManage ? (
            <>
              <Button label="حصة استثنائية" icon="plus" size="lg" onPress={() => setAdding(true)} style={styles.fill} testID="add-session" />
              <Button
                label="تعديل"
                icon="pencil"
                variant="outline"
                size="lg"
                onPress={() => router.push({ pathname: '/program-form', params: { id: program.id } })}
                style={styles.fill}
                testID="edit-program"
              />
            </>
          ) : undefined
        }>
        {program.sessions === undefined ? (
          <StateView icon="info" title="تعذّر عرض الحصص" text="سيرفر هذا النادي لا يرسل حصص البرنامج بعد." />
        ) : tablet ? (
          <View style={styles.columns}>
            <View style={styles.column}>
              {comingList}
              {pastList}
            </View>
            <View style={styles.column}>{info}</View>
          </View>
        ) : (
          <>
            {info}
            {comingList}
            {pastList}
          </>
        )}
        {canManage ? (
          <Button label="حذف البرنامج" icon="trash" variant="dangerGhost" onPress={() => setDeleting(true)} testID="delete-program" />
        ) : null}
      </Screen>

      <SessionFormSheet
        visible={adding}
        title="حصة استثنائية"
        subtitle={program.name}
        submit="إضافة الحصة"
        initial={{ session_date: deviceDate(), start_time: coming[0]?.start_time ?? past[0]?.start_time ?? null, end_time: coming[0]?.end_time ?? past[0]?.end_time ?? null }}
        onSubmit={addSession}
        onClose={() => setAdding(false)}
      />
      <ConfirmSheet
        visible={deleting}
        title="حذف البرنامج نهائيًا؟"
        subtitle={program.name}
        text={`تُحذف معه حصصه كلها (${sessions.length + canceled}) وكل ما سُجّل فيها من حضور وحفظ وتكرار. لا يمكن التراجع.`}
        confirm="حذف البرنامج"
        loading={working}
        onConfirm={remove}
        onClose={() => setDeleting(false)}
        testID="confirm-delete-program"
      />
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  card: {
    gap: 12,
  },
  section: {
    gap: 12,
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
