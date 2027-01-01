import { ApiError, type Api } from '@/api/client';
import type {
  ApiSessionSheet,
  ApiSessionStudent,
  AttendanceStatus,
  MemorizationInput,
  RepetitionSectionInput,
} from '@/api/types';
import { kv } from '@/lib/kv';

/**
 * Offline support. Two things live here, both persisted on the device:
 *
 * - a **cache** of what the server last returned, so screens can open without
 *   a connection;
 * - an **outbox** of changes the teacher made that the server has not accepted
 *   yet. Screens show the cache with the outbox applied on top (`overlay.ts`),
 *   and the outbox is sent in order whenever the server is reachable.
 *
 * The cache is only ever the server's own data; local changes never go in it.
 */

type MutationBase = {
  id: string;
  accountId: string;
  sessionId: number;
  studentId: number;
  /** For messages when the server rejects the change. */
  studentName: string;
  createdAt: number;
};

/** A change waiting to be sent. */
export type Mutation = MutationBase &
  (
    /** A null status clears what was recorded: the student goes back to "not recorded". */
    | { kind: 'status'; status: AttendanceStatus | null; reason: string | null }
    | { kind: 'memorization'; input: MemorizationInput }
    | { kind: 'repetitions'; sections: RepetitionSectionInput[] }
  );

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type NewMutation = DistributiveOmit<Mutation, 'id' | 'createdAt'>;

/** A change the server refused. Kept so the teacher can see what was lost. */
export type FailedMutation = { mutation: Mutation; error: string; failedAt: number };

type CacheEntry = { data: unknown; at: number };

export type SyncState = {
  /** False until the cache and outbox have been read from storage. */
  hydrated: boolean;
  /** Whether the server answered the last time it was tried. */
  online: boolean;
  syncing: boolean;
  /**
   * Goes up when what is on screen should be fetched again: the connection is back and the
   * queue has been sent, or the server refused a change. `useCached` reloads on it.
   */
  refreshes: number;
  cache: Record<string, CacheEntry>;
  outbox: Mutation[];
  failed: FailedMutation[];
};

const CACHE_PREFIX = 'athar.cache.';
const OUTBOX_KEY = 'athar.outbox';
const FAILED_KEY = 'athar.failed';
/** Cached sheets and profiles older than this are dropped at start-up. */
const MAX_CACHE_AGE = 30 * 24 * 60 * 60 * 1000;

/** Keys of the cached resources, all scoped to one account. */
export const cacheKey = {
  programs: (accountId: string) => `${accountId}|programs`,
  program: (accountId: string, programId: number) => `${accountId}|program|${programId}`,
  subjects: (accountId: string) => `${accountId}|subjects`,
  sessions: (accountId: string, programId: number | null) => `${accountId}|sessions|${programId ?? 'all'}`,
  sheet: (accountId: string, sessionId: number) => `${accountId}|sheet|${sessionId}`,
  ahzab: (accountId: string) => `${accountId}|ahzab`,
  student: (accountId: string, studentId: number) => `${accountId}|student|${studentId}`,
  preferences: (accountId: string) => `${accountId}|preferences`,
  students: (accountId: string, sort: string) => `${accountId}|students|${sort}`,
  statistics: (accountId: string, programId: number | null) => `${accountId}|statistics|${programId ?? 'all'}`,
  balances: (accountId: string, balance: string) => `${accountId}|balances|${balance}`,
  account: (accountId: string, studentId: number) => `${accountId}|account|${studentId}`,
  studentOptions: (accountId: string) => `${accountId}|student-options`,
  notifications: (accountId: string) => `${accountId}|notifications`,
};

let state: SyncState = {
  hydrated: false,
  online: true,
  syncing: false,
  refreshes: 0,
  cache: {},
  outbox: [],
  failed: [],
};
const listeners = new Set<() => void>();
let sender: { accountId: string; api: Api } | null = null;
let flushing = false;
/** The cached copies may be behind the server: it was unreachable, or changes were waiting from an earlier launch. */
let stale = false;
let counter = 0;

function update(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function markOffline() {
  stale = true;
  if (state.online) update({ online: false });
}

function saveOutbox(outbox: Mutation[]) {
  update({ outbox });
  void kv.set(OUTBOX_KEY, JSON.stringify(outbox));
}

function saveFailed(failed: FailedMutation[]) {
  update({ failed });
  void kv.set(FAILED_KEY, JSON.stringify(failed));
}

function parse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Two changes of the same kind for the same student in the same session: the later one wins. */
function sameTarget(a: Pick<Mutation, 'kind' | 'accountId' | 'sessionId' | 'studentId'>, b: Mutation): boolean {
  return (
    a.kind === b.kind && a.accountId === b.accountId && a.sessionId === b.sessionId && a.studentId === b.studentId
  );
}

function send(api: Api, mutation: Mutation): Promise<ApiSessionStudent> {
  switch (mutation.kind) {
    case 'status':
      return mutation.status === null
        ? api.clearStatus(mutation.sessionId, mutation.studentId)
        : api.setStatus(mutation.sessionId, mutation.studentId, mutation.status, mutation.reason);
    case 'memorization':
      return api.setMemorization(mutation.sessionId, mutation.studentId, mutation.input);
    case 'repetitions':
      return api.setRepetitions(mutation.sessionId, mutation.studentId, mutation.sections);
  }
}

/** Errors that say "try again later" rather than "this change is wrong". */
function isTemporary(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return error.status === 0 || error.status === 401 || error.status === 429 || error.status >= 500;
}

/**
 * Send the active account's queued changes in order, then ask the screens to
 * reload when their data may be behind the server.
 */
async function flush(): Promise<void> {
  if (flushing || !sender || !state.hydrated) return;
  const { accountId, api } = sender;
  let refused = false;

  if (state.outbox.some((item) => item.accountId === accountId)) {
    flushing = true;
    update({ syncing: true });
    try {
      for (;;) {
        const next = state.outbox.find((item) => item.accountId === accountId);
        if (!next) break;
        try {
          const student = await send(api, next);
          // If the teacher changed it again while this was in flight, the newer entry stays queued.
          saveOutbox(state.outbox.filter((item) => item.id !== next.id));
          syncStore.putSheetStudent(accountId, next.sessionId, student);
          if (!state.online) update({ online: true });
        } catch (error) {
          if (isTemporary(error)) {
            if (error instanceof ApiError && error.status === 0) markOffline();
            break;
          }
          // The server refused this change: set it aside and carry on with the rest.
          refused = true;
          if (state.outbox.some((item) => item.id === next.id)) {
            saveOutbox(state.outbox.filter((item) => item.id !== next.id));
            saveFailed([
              ...state.failed,
              { mutation: next, error: error instanceof ApiError ? error.message : 'تعذّر الحفظ', failedAt: Date.now() },
            ]);
          }
        }
      }
    } finally {
      flushing = false;
      update({ syncing: false });
    }
  }

  // Only after the queue has gone out, so a reload cannot bring back the state from before it.
  if (state.online && (stale || refused)) {
    stale = false;
    update({ refreshes: state.refreshes + 1 });
  }
}

export const syncStore = {
  getState: (): SyncState => state,

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Read the cache and outbox from storage. Call once at start-up. */
  async hydrate(): Promise<void> {
    if (state.hydrated) return;
    const now = Date.now();
    const cache: Record<string, CacheEntry> = {};
    const keys = (await kv.keys()).filter((key) => key.startsWith(CACHE_PREFIX));
    await Promise.all(
      keys.map(async (storageKey) => {
        const entry = parse<CacheEntry | null>(await kv.get(storageKey), null);
        if (entry && now - entry.at < MAX_CACHE_AGE) cache[storageKey.slice(CACHE_PREFIX.length)] = entry;
        else void kv.remove(storageKey);
      }),
    );
    const outbox = parse<Mutation[]>(await kv.get(OUTBOX_KEY), []);
    const failed = parse<FailedMutation[]>(await kv.get(FAILED_KEY), []);
    // Changes left over from an earlier launch: reload once they have been sent.
    if (outbox.length > 0) stale = true;
    update({ hydrated: true, cache, outbox, failed });
  },

  setOnline(online: boolean) {
    if (!online) {
      markOffline();
      return;
    }
    if (!state.online) update({ online: true });
    void flush();
  },

  /**
   * Fetch every list on screen again, after a change made straight on the server (archiving a student,
   * saving a program, moving a session). Waits for queued changes to go out first.
   */
  refresh() {
    if (state.outbox.length > 0) {
      stale = true;
      syncStore.requestFlush();
      return;
    }
    update({ refreshes: state.refreshes + 1 });
  },

  removeCache(key: string) {
    if (state.cache[key] === undefined) return;
    const cache = { ...state.cache };
    delete cache[key];
    update({ cache });
    void kv.remove(CACHE_PREFIX + key);
  },

  /** Store what the server returned for a resource. */
  putCache(key: string, data: unknown) {
    const entry: CacheEntry = { data, at: Date.now() };
    update({ cache: { ...state.cache, [key]: entry } });
    void kv.set(CACHE_PREFIX + key, JSON.stringify(entry));
  },

  /** Put the server's version of one student into a cached attendance sheet. */
  putSheetStudent(accountId: string, sessionId: number, student: ApiSessionStudent) {
    const key = cacheKey.sheet(accountId, sessionId);
    const entry = state.cache[key];
    if (!entry) return;
    const sheet = entry.data as ApiSessionSheet;
    const next: CacheEntry = {
      at: entry.at,
      data: { ...sheet, students: sheet.students.map((item) => (item.id === student.id ? student : item)) },
    };
    update({ cache: { ...state.cache, [key]: next } });
    void kv.set(CACHE_PREFIX + key, JSON.stringify(next));
  },

  /** Queue a change and try to send it. Replaces a queued change of the same kind for the same student. */
  enqueue(input: NewMutation) {
    counter += 1;
    const mutation = { ...input, id: `${Date.now()}-${counter}`, createdAt: Date.now() } as Mutation;
    const index = state.outbox.findIndex((item) => sameTarget(mutation, item));
    saveOutbox(
      index === -1 ? [...state.outbox, mutation] : state.outbox.map((item, at) => (at === index ? mutation : item)),
    );
    void flush();
  },

  /** Whether a change can go straight to the server: it is reachable and nothing is queued ahead. */
  canSendNow(accountId: string): boolean {
    return state.online && !state.outbox.some((item) => item.accountId === accountId);
  },

  /** Forget refused changes once the teacher has seen them. */
  dismissFailed(accountId: string) {
    saveFailed(state.failed.filter((item) => item.mutation.accountId !== accountId));
  },

  /** The account whose queued changes should be sent, with its API. `null` when signed out. */
  setSender(next: { accountId: string; api: Api } | null) {
    sender = next;
  },

  requestFlush() {
    void flush();
  },

  /** Remove everything stored for an account (on sign-out). */
  dropAccount(accountId: string) {
    const prefix = `${accountId}|`;
    const cache: Record<string, CacheEntry> = {};
    for (const [key, entry] of Object.entries(state.cache)) {
      if (key.startsWith(prefix)) void kv.remove(CACHE_PREFIX + key);
      else cache[key] = entry;
    }
    update({ cache });
    saveOutbox(state.outbox.filter((item) => item.accountId !== accountId));
    saveFailed(state.failed.filter((item) => item.mutation.accountId !== accountId));
  },
};
