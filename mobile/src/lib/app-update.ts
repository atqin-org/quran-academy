import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';

import { publicApi } from '@/api/client';
import { APP_VERSION } from '@/lib/account';
import { appReleaseFromServer, isNewer, latestAppRelease, type AppRelease } from '@/lib/app-version';
import { kv } from '@/lib/kv';

/**
 * Looks for a newer version of the app among the GitHub releases, the way the website does for
 * itself, and hands the APK to the phone to install.
 *
 * Only for an APK installed by hand on Android. `extra.releasesRepository` in `app.json` names
 * the repository; a build for a store must leave it empty, because a store updates the app
 * itself and does not allow an app to fetch its own updates.
 *
 * The club's server is asked first (`GET /app-release`, servers with `api_version` 5 or later): it
 * asks GitHub once an hour for everyone. GitHub itself is asked when the server is older, cannot
 * be reached or has no answer; it allows only 60 such questions an hour from one network address,
 * which phones on a shared network can run out of. Neither request carries anything about the user.
 */

const configured: unknown = Constants.expoConfig?.extra?.releasesRepository;
const REPOSITORY = typeof configured === 'string' ? configured : '';
const SUPPORTED = Platform.OS === 'android' && REPOSITORY !== '';

const KEY = 'app-update';
/** The app looks by itself at most this often. Pressing the row always looks. */
const CHECK_EVERY_MS = 12 * 60 * 60 * 1000;
const TIMEOUT_MS = 10_000;

export type AppUpdate = {
  /** False where the app cannot update itself: the row is not shown at all. */
  supported: boolean;
  /** `unknown` until the first answer, and again if looking failed with nothing remembered. */
  status: 'unknown' | 'checking' | 'current' | 'available' | 'failed';
  /** The release to install, when `status` is `available`. */
  release: AppRelease | null;
};

type Saved = { checkedAt: number; latest: AppRelease | null };

let saved: Saved | null = null;
let checking = false;
let failed = false;
let loaded = false;
/** The signed-in club's server, when there is one. */
let server: string | null = null;
let snapshot: AppUpdate = { supported: SUPPORTED, status: 'unknown', release: null };
const listeners = new Set<() => void>();

function publish() {
  const available = saved?.latest && isNewer(saved.latest.version, APP_VERSION) ? saved.latest : null;
  let status: AppUpdate['status'] = 'unknown';
  if (checking) status = 'checking';
  else if (available) status = 'available';
  else if (failed) status = 'failed';
  else if (saved) status = 'current';

  snapshot = { supported: SUPPORTED, status, release: available };
  listeners.forEach((listener) => listener());
}

async function fetchLatest(): Promise<AppRelease | null> {
  if (server) {
    try {
      const release = appReleaseFromServer(await publicApi.appRelease(server), REPOSITORY);
      if (release) return release;
    } catch {
      // An older server, or one that cannot be reached: GitHub is asked below.
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`https://api.github.com/repos/${REPOSITORY}/releases?per_page=50`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    return latestAppRelease(await response.json(), REPOSITORY);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Asks GitHub for the newest app release. Without `force` it does nothing when the last answer
 * is recent enough. A failure keeps the last known answer.
 */
export async function checkForAppUpdate({ force = false }: { force?: boolean } = {}): Promise<void> {
  if (!SUPPORTED || checking) return;
  if (!force && saved && Date.now() - saved.checkedAt < CHECK_EVERY_MS) return;

  checking = true;
  publish();
  try {
    saved = { checkedAt: Date.now(), latest: await fetchLatest() };
    failed = false;
    void kv.set(KEY, JSON.stringify(saved));
  } catch {
    failed = true;
  } finally {
    checking = false;
    publish();
  }
}

/** Tells which server to ask, as soon as an account is open. */
export function setAppUpdateServer(baseUrl: string | null) {
  server = baseUrl;
}

/** Opens the APK's link: the phone downloads it and offers to install it over this app. */
export async function downloadAppUpdate(release: AppRelease): Promise<void> {
  await Linking.openURL(release.url);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // The first screen that asks brings back the last answer, then looks again if it is old.
  if (!loaded && SUPPORTED) {
    loaded = true;
    void kv.get(KEY).then((raw) => {
      if (raw && !saved) {
        try {
          const parsed = JSON.parse(raw) as Saved;
          if (typeof parsed.checkedAt === 'number') saved = { checkedAt: parsed.checkedAt, latest: parsed.latest ?? null };
        } catch {
          // An unreadable note is the same as none.
        }
        publish();
      }
      void checkForAppUpdate();
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Whether a newer version of the app is out, kept up to date while a screen shows it. */
export function useAppUpdate(): AppUpdate {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  );
}
