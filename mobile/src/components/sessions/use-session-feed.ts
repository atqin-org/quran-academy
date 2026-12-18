import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';

import type { ApiSession, ApiSessionSheet } from '@/api/types';
import { deviceClock, deviceDate, serverClock, sessionPhases, sessionStart, type SessionPhase } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { useCached, useSyncState } from '@/sync/hooks';
import { recordedCount } from '@/sync/overlay';
import { cacheKey } from '@/sync/store';

const byStart = (a: ApiSession, b: ApiSession) => sessionStart(a) - sessionStart(b) || a.id - b.id;

type Feed = {
  sessions: ApiSession[];
  /** Server clock minus phone clock when fetched, so "now" stays right while the list is shown from the cache. */
  clockOffset: number;
};

/** The sessions around today, sorted into live, coming and past by the server's clock. */
export function useSessionFeed(programId: number | null) {
  const router = useRouter();
  const { account, api } = useAuth();
  const sync = useSyncState();
  const accountId = account && api ? account.id : null;

  const feed = useCached<Feed>(accountId && cacheKey.sessions(accountId, programId), async () => {
    // The phone's date only bounds the two requests; the server's clock decides what is past.
    const [ahead, behind] = await Promise.all([
      api!.sessions({ from: deviceDate(-1), order: 'asc', per_page: 50, program_id: programId }),
      api!.sessions({ to: deviceDate(1), order: 'desc', per_page: 15, program_id: programId }),
    ]);
    const unique = new Map<number, ApiSession>();
    [...ahead.data, ...behind.data].forEach((session) => unique.set(session.id, session));
    return {
      sessions: [...unique.values()],
      clockOffset: serverClock(ahead.meta.server_time) - deviceClock(),
    };
  });

  // Coming back from a session: its counts have changed.
  const { reload } = feed;
  const seenFocus = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seenFocus.current) reload();
      seenFocus.current = true;
    }, [reload]),
  );

  const sessions = feed.data?.sessions ?? [];
  const now = deviceClock() + (feed.data?.clockOffset ?? 0);
  const phases = sessionPhases(sessions, now);
  const phaseOf = (session: ApiSession): SessionPhase => phases.get(session.id) ?? 'upcoming';

  const pending = accountId ? sync.outbox.filter((item) => item.accountId === accountId) : [];
  const recorded = (session: ApiSession) =>
    recordedCount(
      session,
      accountId ? ((sync.cache[cacheKey.sheet(accountId, session.id)]?.data ?? null) as ApiSessionSheet | null) : null,
      pending,
    );

  /** A past session opens its read-only record, anything else the attendance screen. */
  const open = (session: ApiSession) =>
    router.push({
      pathname: phaseOf(session) === 'past' ? '/record/[id]' : '/session/[id]',
      params: { id: session.id },
    });

  return {
    feed,
    now,
    phaseOf,
    recorded,
    open,
    live: sessions.filter((session) => phaseOf(session) === 'live').sort(byStart),
    coming: sessions.filter((session) => ['next', 'upcoming'].includes(phaseOf(session))).sort(byStart),
    past: sessions.filter((session) => phaseOf(session) === 'past').sort((a, b) => byStart(b, a)),
  };
}
