import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { createApi, publicApi, type Api } from '@/api/client';
import type { ApiUser, ServerInfo } from '@/api/types';
import { storage } from '@/lib/storage';
import { syncStore } from '@/sync/store';

/** A staff member's account on one association's server. */
export type Account = {
  /** `<base url>#<user id>` */
  id: string;
  /** e.g. `https://riyadh.athar.app` */
  baseUrl: string;
  serverName: string;
  /** IANA timezone of the server's dates and times. */
  timezone: string;
  user: ApiUser;
  /** Null once signed out; the account then only pre-fills the sign-in form. */
  token: string | null;
  /** "حفظ المعلومات": keep the entry in the saved list after signing out. */
  remembered: boolean;
};

type SignInInput = {
  baseUrl: string;
  server: ServerInfo;
  email: string;
  password: string;
  remember: boolean;
};

type AuthStore = {
  /** False until the saved accounts have been read from storage. */
  ready: boolean;
  accounts: Account[];
  /** The signed-in account, or `null` when signed out. */
  account: Account | null;
  /** API bound to the signed-in account. */
  api: Api | null;
  switchAccount: (id: string) => void;
  /** Throws `ApiError` with the server's message when the sign-in is refused. */
  signIn: (input: SignInInput) => Promise<void>;
  signOut: () => Promise<void>;
  /** Replace the signed-in user's details, e.g. after a password change. */
  updateUser: (user: ApiUser) => void;
};

const AuthContext = createContext<AuthStore | null>(null);

const STORAGE_KEY = 'athar.accounts.v1';


type Persisted = { accounts: Account[]; activeId: string | null };

export function fullName(user: ApiUser): string {
  return [user.name, user.last_name].filter(Boolean).join(' ');
}



/** Sessions and saved accounts, persisted on the device. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>({ accounts: [], activeId: null });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    storage.get(STORAGE_KEY).then((raw) => {
      if (cancelled) return;
      try {
        if (raw) setState(JSON.parse(raw) as Persisted);
      } catch {
        // Corrupt data: start signed out.
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const commit = (update: (current: Persisted) => Persisted) =>
    setState((current) => {
      const next = update(current);
      void storage.set(STORAGE_KEY, JSON.stringify(next));
      return next;
    });

  const active = state.accounts.find((item) => item.id === state.activeId && item.token) ?? null;

  /** Forget a token the server no longer accepts, or one we just revoked. */
  const dropSession = (id: string) =>
    commit((current) => ({
      activeId: current.activeId === id ? null : current.activeId,
      accounts: current.accounts
        .filter((item) => item.id !== id || item.remembered)
        .map((item) => (item.id === id ? { ...item, token: null } : item)),
    }));

  const api = active?.token ? createApi(active.baseUrl, active.token, () => dropSession(active.id)) : null;

  const store: AuthStore = {
    ready,
    accounts: state.accounts,
    account: active,
    api,
    switchAccount: (id) => commit((current) => ({ ...current, activeId: id })),
    signIn: async ({ baseUrl, server, email, password, remember }) => {
      // With a temporary password the server refuses everything else until it is changed;
      // the tabs send the user to the change-password screen.
      const { token, user } = await publicApi.login(baseUrl, email.trim(), password, `Athar (${Platform.OS})`);
      const id = `${baseUrl}#${user.id}`;
      commit((current) => {
        const existing = current.accounts.find((item) => item.id === id);
        const account: Account = {
          id,
          baseUrl,
          serverName: server.name,
          timezone: server.timezone,
          user,
          token,
          remembered: remember,
        };
        return {
          activeId: id,
          accounts: existing
            ? current.accounts.map((item) => (item.id === id ? account : item))
            : [...current.accounts, account],
        };
      });
    },
    signOut: async () => {
      if (!active) return;
      try {
        await api?.logout();
      } catch {
        // The token is dropped locally either way.
      }
      // Students' data and unsent changes do not stay on the device after signing out.
      syncStore.dropAccount(active.id);
      dropSession(active.id);
    },
    updateUser: (user) =>
      commit((current) => ({
        ...current,
        accounts: current.accounts.map((item) => (item.id === current.activeId ? { ...item, user } : item)),
      })),
  };

  return <AuthContext value={store}>{children}</AuthContext>;
}

export function useAuth(): AuthStore {
  const store = use(AuthContext);
  if (!store) throw new Error('useAuth must be used inside <AuthProvider>');
  return store;
}

/** The signed-in account and its API. Only for screens behind the sign-in gate. */
export function useSession(): { account: Account; api: Api } {
  const { account, api } = useAuth();
  if (!account || !api) throw new Error('useSession needs a signed-in account');
  return { account, api };
}
