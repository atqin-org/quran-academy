import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import type { ApiSessionStudent } from '@/api/types';
import { AttendanceControls } from '@/components/attendance/attendance-controls';
import { studentCaption, StudentCard } from '@/components/attendance/student-card';
import { useListAdvance } from '@/components/attendance/use-list-advance';
import { useSessionSheet } from '@/components/attendance/use-session-sheet';
import { DetailHeader, Screen, SCREEN_GAP } from '@/components/screen';
import { SessionMenu } from '@/components/sessions/session-menu';
import { HifdhSheet } from '@/components/sheets/hifdh-sheet';
import { StudentDetailSheet } from '@/components/sheets/student-detail-sheet';
import { TikrarSheet } from '@/components/sheets/tikrar-sheet';
import { SyncBanner } from '@/components/sync-banner';
import { Avatar } from '@/components/ui/avatar';
import { Badge, CreditsBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ProgressBar, QuranProgress } from '@/components/ui/progress';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError, StateView } from '@/components/ui/state-view';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { useAutoScroll } from '@/lib/auto-scroll';
import { creditsTone, STATUS_LABEL, studentName, timeRange } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { statusColor } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

type OpenSheet = { kind: 'details' | 'hifdh' | 'tikrar'; studentId: number };

/** Records attendance, memorization and repetition for one session. */
export default function AttendanceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const router = useRouter();
  const tablet = useIsTablet();
  const theme = useTheme();
  const { ready, account, api } = useAuth();
  const data = useSessionSheet(account, api, sessionId);
  const [open, setOpen] = useState<OpenSheet | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const autoScroll = useAutoScroll();
  const { listRef, onScrollOffset, onRowLayout, advance } = useListAdvance(SCREEN_GAP);

  if (!ready) return null;
  if (!account || !api) return <Redirect href="/sign-in" />;

  const { sheetData, sheet, ahzab, roster } = data;

  if (!sheet) {
    return (
      <Screen header={<DetailHeader title={`الجلسة ${sessionId}`} subtitle="تسجيل الحضور" />}>
        {sheetData.loading ? (
          <SkeletonList rows={6} />
        ) : (
          <LoadError
            title="تعذّر فتح الحصة"
            message={sheetData.offline ? 'هذه الحصة غير محفوظة على الجهاز. اتصل بالإنترنت لفتحها.' : sheetData.error}
            onRetry={sheetData.reload}
          />
        )}
      </Screen>
    );
  }

  const { session } = sheet;
  const sheetStudent = (kind: OpenSheet['kind']) =>
    open?.kind === kind ? (roster.find((student) => student.id === open.studentId) ?? null) : null;
  const closeSheet = () => setOpen(null);

  const actions = (student: ApiSessionStudent) => ({
    onStatus: (status: Parameters<typeof data.setStatus>[1]) => {
      // Correcting a student who was already marked does not move the list.
      const firstMark = !student.attendance;
      const last = roster.indexOf(student) === roster.length - 1;
      data.setStatus(student, status);
      // The list moves up by one student, so the next one arrives where this one was.
      if (autoScroll && firstMark && !last && !tablet) advance(student.id);
    },
    onReason: (reason: string) => data.setReason(student, reason),
    onHifdh: () => setOpen({ kind: 'hifdh', studentId: student.id }),
    onTikrar: () => setOpen({ kind: 'tikrar', studentId: student.id }),
  });

  const header = (
    <DetailHeader
      title={`الجلسة ${session.id}`}
      subtitle={[timeRange(session), session.is_optional && 'اختيارية', session.program?.name].filter(Boolean).join(' · ')}
      trailing={
        <View style={styles.trailing}>
          {data.pendingCount > 0 ? (
            <Badge icon="refresh" label={`بانتظار المزامنة · ${data.pendingCount}`} testID="sheet-pending" />
          ) : (
            <Badge icon="circleCheck" label="محفوظ" testID="sheet-saved" />
          )}
          <SessionMenu
            session={session}
            withAutoScroll={!tablet}
            onCanceled={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        </View>
      }
      bordered
    />
  );

  const summary = (
    <View style={styles.summary}>
      <Txt variant="bodyLg" lh={24} weight={600} testID="recorded-count">
        {`سُجّل ${data.recorded} من ${roster.length}${roster.length > 0 && data.recorded === roster.length ? ' · اكتمل' : ''}`}
      </Txt>
      <ProgressBar percent={roster.length ? (data.recorded / roster.length) * 100 : 0} height={4} />
      <Txt variant="bodyXs" color={theme.fgMuted}>
        {`${data.count('present')} حاضر · ${data.count('absent')} غائب · ${data.count('excused')} معذور · ${data.count('late_excused')} متأخر · ${data.count('kicked')} مطرود`}
      </Txt>
    </View>
  );

  const sheets = (
    <>
      <StudentDetailSheet
        student={sheetStudent('details')}
        accountId={account.id}
        load={(studentId) => api.student(studentId)}
        onClose={closeSheet}
      />
      <HifdhSheet
        student={sheetStudent('hifdh')}
        sessionId={session.id}
        ahzab={ahzab}
        onClose={closeSheet}
        onSave={async (student, input) => {
          await data.saveMemorization(student, input);
          closeSheet();
        }}
      />
      <TikrarSheet
        student={sheetStudent('tikrar')}
        sessionId={session.id}
        classmates={roster}
        supervisor={account.user}
        ahzab={ahzab}
        onClose={closeSheet}
        onSave={async (student, sections) => {
          await data.saveRepetitions(student, sections);
          closeSheet();
        }}
      />
    </>
  );

  if (tablet && roster.length > 0) {
    // The first student still to record, unless one was chosen.
    const selected =
      roster.find((student) => student.id === selectedId) ?? roster.find((student) => !student.attendance) ?? roster[0];
    const after = roster.slice(roster.indexOf(selected) + 1);
    const nextStudent = after.find((student) => !student.attendance) ?? after[0];
    return (
      <Screen header={header} scroll={false}>
        <View style={styles.panes}>
          <ScrollView
            style={styles.roster}
            contentContainerStyle={styles.rosterContent}
            refreshControl={<RefreshControl refreshing={sheetData.loading} onRefresh={sheetData.reload} />}>
            <View style={styles.rosterSummary}>{summary}</View>
            {roster.map((student) => (
              <RosterRow
                key={student.id}
                student={student}
                selected={student.id === selected.id}
                unsynced={data.unsynced.has(student.id)}
                onPress={() => setSelectedId(student.id)}
              />
            ))}
          </ScrollView>
          <ScrollView style={styles.fill} contentContainerStyle={styles.workspace} keyboardShouldPersistTaps="handled">
            <SyncBanner />
            <Card style={styles.workCard}>
              <View style={styles.person}>
                <Avatar name={studentName(selected)} size="lg" />
                <View style={styles.fill}>
                  <Txt variant="h4">{studentName(selected)}</Txt>
                  <Txt variant="bodyXs" color={theme.fgMuted}>
                    {studentCaption(selected)}
                  </Txt>
                </View>
                {['warning', 'danger'].includes(creditsTone(selected.credits)) ? (
                  <CreditsBadge credits={selected.credits} />
                ) : null}
              </View>
              <AttendanceControls
                key={selected.id}
                student={selected}
                ahzab={ahzab}
                listenerName={data.listenerName}
                {...actions(selected)}
              />
            </Card>
            <Card style={styles.workCard}>
              <Txt variant="h5">التقدّم</Txt>
              <QuranProgress
                kind="hifdh"
                hizbs={selected.memorization.total_hizbs}
                percent={selected.memorization.percentage}
              />
              <QuranProgress
                kind="tikrar"
                hizbs={selected.repetition.tested_hizbs}
                percent={selected.repetition.percentage}
              />
              <Button
                label="تفاصيل الطالب"
                variant="outline"
                onPress={() => setOpen({ kind: 'details', studentId: selected.id })}
                testID={`student-${selected.id}`}
              />
            </Card>
            {nextStudent ? (
              <Button
                label={`الطالب التالي: ${studentName(nextStudent)}`}
                icon="arrowLeft"
                size="lg"
                onPress={() => setSelectedId(nextStudent.id)}
                testID="next-student"
              />
            ) : null}
          </ScrollView>
        </View>
        {sheets}
      </Screen>
    );
  }

  return (
    <>
      <Screen
        header={header}
        onRefresh={sheetData.reload}
        refreshing={sheetData.loading}
        scrollRef={listRef}
        onScrollOffset={onScrollOffset}>
        {summary}
        {roster.map((student) => (
          <View key={student.id} onLayout={onRowLayout(student.id)}>
            <StudentCard
              student={student}
              ahzab={ahzab}
              listenerName={data.listenerName}
              unsynced={data.unsynced.has(student.id)}
              onDetails={() => setOpen({ kind: 'details', studentId: student.id })}
              {...actions(student)}
            />
          </View>
        ))}
        {roster.length === 0 ? (
          <StateView icon="users" title="لا يوجد طلاب في هذه الحصة" text="يظهر هنا طلاب فئة البرنامج عند تسجيلهم." />
        ) : null}
      </Screen>
      {sheets}
    </>
  );
}

type RosterRowProps = { student: ApiSessionStudent; selected: boolean; unsynced: boolean; onPress: () => void };

/** A name in the tablet's roster: a dot and a word for the status. */
function RosterRow({ student, selected, unsynced, onPress }: RosterRowProps) {
  const theme = useTheme();
  const status = student.attendance?.status;
  const tone = creditsTone(student.credits);
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.rosterRow,
        { borderBottomColor: theme.borderSubtle },
        selected && { backgroundColor: theme.subtle },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      testID={`roster-${student.id}`}>
      <View
        style={[
          styles.dot,
          status ? { backgroundColor: statusColor(theme, status).dot } : { borderWidth: 1.5, borderColor: theme.borderStrong },
        ]}
      />
      <View style={styles.fill}>
        <Txt weight={selected ? 600 : 500} numberOfLines={1}>
          {studentName(student)}
        </Txt>
        <Txt variant="bodyXs" color={theme.fgMuted}>
          {[status ? STATUS_LABEL[status] : 'لم يُسجّل بعد', unsynced && 'بانتظار المزامنة'].filter(Boolean).join(' · ')}
        </Txt>
      </View>
      {tone === 'warning' || tone === 'danger' ? <CreditsBadge credits={student.credits} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  summary: {
    gap: 8,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  panes: {
    flex: 1,
    flexDirection: 'row',
  },
  roster: {
    flexGrow: 0,
    width: 320,
  },
  rosterContent: {
    paddingBottom: 32,
  },
  rosterSummary: {
    padding: 16,
  },
  rosterRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  workspace: {
    padding: 16,
    gap: 16,
  },
  workCard: {
    gap: 16,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
