import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ApiSession } from '@/api/types';
import { Screen, TabHeader } from '@/components/screen';
import { SessionHero, SessionRow } from '@/components/sessions/session-cards';
import { useSessionFeed } from '@/components/sessions/use-session-feed';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { SectionTitle } from '@/components/ui/card';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError, StateView } from '@/components/ui/state-view';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { dayLabel, longDay, slashDate, wallClock } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey, syncStore } from '@/sync/store';
import { useTheme } from '@/theme/use-theme';

/** Coming and past sessions shown before "عرض الكل". */
const PREVIEW = 3;
/** Sessions whose attendance sheets are downloaded ahead of time, for use offline. */
const PREFETCH_LIMIT = 4;
/** A downloaded sheet younger than this is not fetched again. */
const PREFETCH_MAX_AGE = 5 * 60 * 1000;

/** Home: today's session first, then the next and the last ones. */
export default function SessionsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const tablet = useIsTablet();
  const { account, api } = useAuth();
  const [programId, setProgramId] = useState<number | null>(null);

  const accountId = account && api ? account.id : null;
  const programs = useCached(accountId && cacheKey.programs(accountId), () => api!.programs());
  const { feed, now, phaseOf, recorded, open, live, coming, past } = useSessionFeed(programId);

  const todayStart = now - (now % 86_400_000);
  const isToday = (session: ApiSession) => wallClock(session.session_date) === todayStart;
  const today = [...live, ...coming.filter(isToday)];
  const later = coming.filter((session) => !isToday(session));
  const next = later[0];

  // Download the sheets the teacher is about to need, so they open without a connection.
  const prefetchIds = [...today, ...later.slice(0, 1), ...past.filter(isToday)]
    .map((session) => session.id)
    .slice(0, PREFETCH_LIMIT);
  const prefetch = useEffectEvent(() => {
    if (!accountId || !api) return;
    const { cache } = syncStore.getState();
    const fresh = (key: string) => cache[key] !== undefined && Date.now() - cache[key].at < PREFETCH_MAX_AGE;
    const ahzabKey = cacheKey.ahzab(accountId);
    if (cache[ahzabKey] === undefined) {
      api.ahzab().then((data) => syncStore.putCache(ahzabKey, data), () => {});
    }
    for (const id of prefetchIds) {
      const key = cacheKey.sheet(accountId, id);
      if (!fresh(key)) api.sessionSheet(id).then((data) => syncStore.putCache(key, data), () => {});
    }
  });
  const fetchedAt = feed.offline ? null : feed.updatedAt;
  useEffect(() => {
    if (fetchedAt !== null) prefetch();
  }, [fetchedAt]);

  const list = (title: string, sessions: ApiSession[], filter: 'coming' | 'past') =>
    sessions.length > 0 ? (
      <View style={[styles.section, tablet && styles.fill]}>
        <SectionTitle
          title={title}
          action="عرض الكل"
          onAction={() =>
            router.push({ pathname: '/all-sessions', params: { filter, ...(programId ? { program: programId } : null) } })
          }
          testID={`all-${filter}`}
        />
        {sessions.slice(0, PREVIEW).map((session) => (
          <SessionRow
            key={session.id}
            session={session}
            phase={phaseOf(session)}
            recorded={recorded(session)}
            showProgram={programId === null}
            onPress={() => open(session)}
          />
        ))}
      </View>
    ) : null;

  return (
    <Screen
      header={
        <TabHeader
          title="الحصص"
          subtitle={longDay(now)}
          action={
            <Button
              label="البرامج"
              icon="calendarDays"
              variant="outline"
              size="sm"
              onPress={() => router.push('/programs')}
              testID="open-programs"
            />
          }
        />
      }
      onRefresh={feed.reload}
      refreshing={feed.loading && feed.data !== null}>
      <ChipRow>
        <Chip label="كل البرامج" selected={programId === null} onPress={() => setProgramId(null)} testID="program-all" />
        {(programs.data ?? []).map((program) => (
          <Chip
            key={program.id}
            label={program.name}
            selected={programId === program.id}
            onPress={() => setProgramId(program.id)}
            testID={`program-${program.id}`}
          />
        ))}
      </ChipRow>

      {feed.data === null ? (
        feed.loading ? (
          <SkeletonList hero />
        ) : (
          <LoadError title="تعذّر تحميل الحصص" message={feed.error} onRetry={feed.reload} />
        )
      ) : (
        <>
          {feed.error ? (
            <Txt variant="bodySm" color={theme.dangerFg}>
              {feed.error}
            </Txt>
          ) : null}

          {today.length > 0 ? (
            today.map((session) => (
              <SessionHero
                key={session.id}
                session={session}
                phase={phaseOf(session)}
                recorded={recorded(session)}
                onPress={() => open(session)}
              />
            ))
          ) : (
            <StateView
              icon="calendar"
              title="لا توجد حصص اليوم"
              text={
                next
                  ? `الحصة القادمة ${dayLabel(next.session_date, now)} ${slashDate(next.session_date)}${next.start_time ? ` على الساعة ${next.start_time}` : ''}.`
                  : 'ستظهر حصصك هنا عند إنشاء برنامج من زر «البرامج».'
              }
              testID="no-sessions-today"
            />
          )}

          <View style={tablet ? styles.columns : styles.stack}>
            {list('القادمة', later, 'coming')}
            {list('السابقة', past, 'past')}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  section: {
    gap: 12,
  },
  stack: {
    gap: 24,
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
});
