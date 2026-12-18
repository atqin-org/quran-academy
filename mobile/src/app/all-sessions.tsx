import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiSession } from '@/api/types';
import { DetailHeader, Screen } from '@/components/screen';
import { SessionRow } from '@/components/sessions/session-cards';
import { useSessionFeed } from '@/components/sessions/use-session-feed';
import { Button } from '@/components/ui/button';
import { SectionTitle } from '@/components/ui/card';
import { Chip, ChipRow } from '@/components/ui/chip';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError, StateView } from '@/components/ui/state-view';
import { useIsTablet } from '@/hooks/use-layout';
import { useAuth } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey } from '@/sync/store';

type Filter = 'all' | 'coming' | 'past';

const PAGE = 15;

/** Every session: today, the coming ones, then the past ones a page at a time. */
export default function AllSessionsScreen() {
  const params = useLocalSearchParams<{ filter?: Filter; program?: string }>();
  const { ready, account, api } = useAuth();
  const tablet = useIsTablet();
  const [filter, setFilter] = useState<Filter>(params.filter ?? 'all');
  const programId = params.program ? Number(params.program) : null;

  const accountId = account && api ? account.id : null;
  const programs = useCached(accountId && cacheKey.programs(accountId), () => api!.programs());
  const { feed, phaseOf, recorded, open, live, coming, past } = useSessionFeed(programId);

  /** Pages older than what the feed holds, counted back from `anchor`. */
  const [older, setOlder] = useState<{ sessions: ApiSession[]; anchor: string | null; page: number; done: boolean }>({
    sessions: [],
    anchor: null,
    page: 0,
    done: false,
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);

  const oldest = past[past.length - 1];
  const loadMore = async () => {
    if (!api || !oldest) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = older.page + 1;
      const anchor = older.anchor ?? oldest.session_date;
      const result = await api.sessions({ to: anchor, order: 'desc', per_page: PAGE, page, program_id: programId });
      setOlder((current) => ({
        sessions: [...current.sessions, ...result.data],
        anchor,
        page,
        done: page >= result.meta.last_page,
      }));
    } catch (error) {
      setMoreError(error instanceof ApiError ? error.message : 'تعذّر تحميل المزيد');
    } finally {
      setLoadingMore(false);
    }
  };

  if (!ready) return null;
  if (!account) return <Redirect href="/sign-in" />;

  const known = new Set(past.map((session) => session.id));
  const allPast = [...past, ...older.sessions.filter((session) => !known.has(session.id))];
  const program = programs.data?.find((item) => item.id === programId);

  const rows = (sessions: ApiSession[], phase?: 'past') =>
    sessions.map((session) => (
      <SessionRow
        key={session.id}
        session={session}
        phase={phase ?? phaseOf(session)}
        recorded={recorded(session)}
        showProgram={programId === null}
        onPress={() => open(session)}
      />
    ));

  const comingPart = (
    <>
      {live.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle title="الآن" />
          {rows(live)}
        </View>
      ) : null}
      {coming.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle title="القادمة" />
          {rows(coming)}
        </View>
      ) : null}
    </>
  );
  const pastPart =
    allPast.length > 0 ? (
      <View style={styles.section}>
        <SectionTitle title="السابقة" />
        {rows(allPast, 'past')}
        {older.done || past.length < PAGE - 1 ? null : (
          <Button
            label={moreError ?? 'عرض المزيد'}
            variant="outline"
            loading={loadingMore}
            onPress={loadMore}
            testID="more-past"
          />
        )}
      </View>
    ) : null;

  const empty =
    (filter === 'all' && live.length + coming.length + allPast.length === 0) ||
    (filter === 'coming' && live.length + coming.length === 0) ||
    (filter === 'past' && allPast.length === 0);

  return (
    <Screen
      header={<DetailHeader title="كل الحصص" subtitle={program?.name ?? 'كل البرامج'} />}
      onRefresh={feed.reload}
      refreshing={feed.loading && feed.data !== null}>
      <ChipRow>
        <Chip label="الكل" selected={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="القادمة" selected={filter === 'coming'} onPress={() => setFilter('coming')} />
        <Chip label="السابقة" selected={filter === 'past'} onPress={() => setFilter('past')} />
      </ChipRow>

      {feed.data === null ? (
        feed.loading ? (
          <SkeletonList rows={7} />
        ) : (
          <LoadError title="تعذّر تحميل الحصص" message={feed.error} onRetry={feed.reload} />
        )
      ) : empty ? (
        <StateView icon="calendar" title="لا توجد حصص" text="غيّر المرشّح لعرض حصص أخرى." />
      ) : tablet && filter === 'all' ? (
        <View style={styles.columns}>
          <View style={styles.column}>{comingPart}</View>
          <View style={styles.column}>{pastPart}</View>
        </View>
      ) : (
        <View style={styles.stack}>
          {filter === 'past' ? null : comingPart}
          {filter === 'coming' ? null : pastPart}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  column: {
    flex: 1,
    gap: 24,
  },
});
