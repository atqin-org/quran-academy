import type {
  ApiBalances,
  ApiGroup,
  ApiGroupChoices,
  ApiHizb,
  ApiNotification,
  ApiNotificationPreference,
  ApiNotifications,
  ApiProgram,
  ApiSession,
  ApiSessionSheet,
  ApiSessionStudent,
  ApiStatistics,
  ApiStudent,
  ApiStudentAccount,
  ApiStudentDetail,
  ApiStudentOptions,
  ApiUser,
  AttendanceStatus,
  BalanceFilter,
  MemorizationInput,
  NotificationType,
  Paginated,
  ProgramInput,
  RepetitionSectionInput,
  ServerInfo,
  SessionInput,
  StudentInput,
} from './types';

/** A failed API call, with the server's (Arabic) message when it sent one. */
export class ApiError extends Error {
  constructor(
    message: string,
    /** HTTP status, or 0 when the server could not be reached. */
    readonly status: number,
    /** Machine-readable code, e.g. `password_change_required`. */
    readonly code?: string,
    /** Validation messages keyed by dotted field path. */
    readonly errors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const NETWORK_MESSAGE = 'تعذّر الاتصال بالسيرفر. تحقق من الاتصال وحاول مجدداً.';

/**
 * The lowest `api_version` (from `GET /server`) this app works with. Version 2
 * added notifications, payments, and creating and editing students. Version 3
 * added the archive and managing programs and sessions: on a version 2 server
 * those actions answer with `OUTDATED_SERVER_MESSAGE` and the rest still works.
 * Version 4 names the account in each push; from an older server a push opens the
 * account in use.
 */
export const MIN_API_VERSION = 2;

export const OUTDATED_SERVER_MESSAGE = 'سيرفر هذا النادي بإصدار أقدم من التطبيق. يجب تحديث السيرفر أولًا.';

/** Laravel's answer for an endpoint the deployment does not have. */
const MISSING_ROUTE = /^The route .+ could not be found\.?$/i;
const TIMEOUT_MS = 10_000;

/**
 * Turns what the user typed or scanned into the deployment's base URL.
 * A bare host gets https, except localhost and IP addresses, which get http.
 */
export function toBaseUrl(input: string): string {
  const trimmed = input.trim().replace(/\s+/g, '');
  if (!trimmed) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `${/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/|$)/i.test(trimmed) ? 'http' : 'https'}://${trimmed}`;
  const match = /^([a-z][a-z0-9+.-]*:\/\/[^/?#]+)/i.exec(withScheme);
  return match ? match[1].toLowerCase() : '';
}

/** Host shown to the user, e.g. `riyadh.athar.app`. */
export function hostOf(baseUrl: string): string {
  return baseUrl.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  token?: string | null;
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
};

async function request<T>(baseUrl: string, path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', token, body, query } = options;
  const search = Object.entries(query ?? {})
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  const url = `${baseUrl}/api/v1${path}${search ? `?${search}` : ''}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? null : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : null),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(NETWORK_MESSAGE, 0);
  } finally {
    clearTimeout(timer);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Not JSON: handled below by the status check.
  }

  if (!response.ok) {
    const data = (payload ?? {}) as { message?: string; code?: string; errors?: Record<string, string[]> };
    const firstFieldError = Object.values(data.errors ?? {})[0]?.[0];
    const missingRoute = response.status === 404 && MISSING_ROUTE.test(data.message ?? '');
    throw new ApiError(
      missingRoute
        ? OUTDATED_SERVER_MESSAGE
        : (firstFieldError ?? data.message ?? `تعذّر تنفيذ الطلب (${response.status})`),
      response.status,
      data.code,
      data.errors,
    );
  }

  return payload as T;
}

/** Calls that need no account. */
export const publicApi = {
  server: (baseUrl: string) => request<ServerInfo>(baseUrl, '/server'),

  /** The newest app release the server knows of. Servers with `api_version` 5 or later. */
  appRelease: (baseUrl: string) => request<{ version: string | null; url: string | null }>(baseUrl, '/app-release'),

  login: (baseUrl: string, email: string, password: string, deviceName: string) =>
    request<{ token: string; user: ApiUser }>(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email, password, device_name: deviceName },
    }),

  forgotPassword: (baseUrl: string, email: string) =>
    request<{ message: string }>(baseUrl, '/auth/forgot-password', { method: 'POST', body: { email } }),
};

type SessionsQuery = {
  from?: string;
  to?: string;
  program_id?: number | null;
  order?: 'asc' | 'desc';
  per_page?: number;
  page?: number;
};

export type StudentSort = 'name' | 'memorization' | 'attendance';

type StudentsQuery = {
  search?: string;
  sort?: StudentSort;
  page?: number;
  per_page?: number;
  /** The archive instead of the active students. */
  archived?: boolean;
};

type BalancesQuery = { search?: string; balance?: BalanceFilter; page?: number; per_page?: number };

/** The API as one signed-in account sees it. */
export function createApi(baseUrl: string, token: string, onUnauthorized: () => void) {
  const call = async <T>(path: string, options: Omit<RequestOptions, 'token'> = {}): Promise<T> => {
    try {
      return await request<T>(baseUrl, path, { ...options, token });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onUnauthorized();
      throw error;
    }
  };
  const data = async <T>(path: string, options?: Omit<RequestOptions, 'token'>) =>
    (await call<{ data: T }>(path, options)).data;

  return {
    logout: () => call<{ message: string }>('/auth/logout', { method: 'POST' }),
    me: () => data<ApiUser>('/me'),
    programs: () => data<ApiProgram[]>('/programs'),
    program: (programId: number) => data<ApiProgram>(`/programs/${programId}`),
    createProgram: (body: ProgramInput) => data<ApiProgram>('/programs', { method: 'POST', body }),
    updateProgram: (programId: number, body: ProgramInput) =>
      data<ApiProgram>(`/programs/${programId}`, { method: 'PUT', body }),
    /** Permanent: the program's sessions and their records go with it. */
    deleteProgram: (programId: number) => call<{ message: string }>(`/programs/${programId}`, { method: 'DELETE' }),
    subjects: () => data<{ id: number; name: string }[]>('/subjects'),
    ahzab: () => data<ApiHizb[]>('/quran/ahzab'),

    sessions: (query: SessionsQuery) => call<Paginated<ApiSession>>('/sessions', { query }),
    sessionSheet: (sessionId: number) => data<ApiSessionSheet>(`/sessions/${sessionId}`),
    /** An extra session outside the program's weekly days. */
    addSession: (programId: number, body: SessionInput) =>
      data<ApiSession>(`/programs/${programId}/sessions`, { method: 'POST', body }),
    updateSession: (sessionId: number, body: SessionInput) =>
      data<ApiSession>(`/sessions/${sessionId}`, { method: 'PUT', body }),
    cancelSession: (sessionId: number) => data<ApiSession>(`/sessions/${sessionId}/cancel`, { method: 'POST' }),
    /** Optional sessions use no credit; the server refunds or deducts what was already recorded. */
    setSessionOptional: (sessionId: number, optional: boolean) =>
      data<ApiSession>(`/sessions/${sessionId}/optional`, { method: 'PUT', body: { is_optional: optional } }),

    setStatus: (sessionId: number, studentId: number, status: AttendanceStatus, reason: string | null) =>
      data<ApiSessionStudent>(`/sessions/${sessionId}/attendances/${studentId}`, {
        method: 'PUT',
        body: { status, reason },
      }),

    /** Undoes a status picked by mistake. The server refuses once memorization or repetition is recorded. */
    clearStatus: (sessionId: number, studentId: number) =>
      data<ApiSessionStudent>(`/sessions/${sessionId}/attendances/${studentId}`, { method: 'DELETE' }),

    setMemorization: (
      sessionId: number,
      studentId: number,
      body: MemorizationInput,
    ) =>
      data<ApiSessionStudent>(`/sessions/${sessionId}/attendances/${studentId}/memorization`, {
        method: 'PUT',
        body,
      }),

    setRepetitions: (sessionId: number, studentId: number, sections: RepetitionSectionInput[]) =>
      data<ApiSessionStudent>(`/sessions/${sessionId}/students/${studentId}/repetitions`, {
        method: 'PUT',
        body: { sections },
      }),

    student: (studentId: number) => data<ApiStudentDetail>(`/students/${studentId}`),
    students: ({ archived, ...query }: StudentsQuery) =>
      call<Paginated<ApiStudent>>('/students', { query: { ...query, archived: archived ? 1 : undefined } }),
    archiveStudent: (studentId: number) => data<ApiStudentDetail>(`/students/${studentId}`, { method: 'DELETE' }),
    /** Admins only. */
    restoreStudent: (studentId: number) =>
      data<ApiStudentDetail>(`/students/${studentId}/restore`, { method: 'POST' }),
    createStudent: (body: StudentInput) => data<ApiStudentDetail>('/students', { method: 'POST', body }),
    updateStudent: (studentId: number, body: StudentInput) =>
      data<ApiStudentDetail>(`/students/${studentId}`, { method: 'PUT', body }),
    studentOptions: () => data<ApiStudentOptions>('/student-options'),
    groups: async (clubId: number, categoryId: number): Promise<ApiGroupChoices> => {
      const answer = await call<{ data: ApiGroup[]; meta?: { restricted?: boolean } }>('/groups', {
        query: { club_id: clubId, category_id: categoryId },
      });
      return { items: answer.data, restricted: answer.meta?.restricted === true };
    },

    balances: (query: BalancesQuery) => call<ApiBalances>('/payments/balances', { query }),
    studentAccount: (studentId: number) => data<ApiStudentAccount>(`/students/${studentId}/payments`),
    recordPayment: (studentId: number, body: { type: 'sub'; value: number } | { type: 'ins' }) =>
      data<ApiStudentAccount>(`/students/${studentId}/payments`, { method: 'POST', body }),

    statistics: (programId: number | null) => data<ApiStatistics>('/statistics/summary', { query: { program_id: programId } }),

    changePassword: (body: { current_password: string; password: string; password_confirmation: string }) =>
      data<ApiUser>('/auth/password', { method: 'PUT', body }),

    notifications: (page = 1) => call<ApiNotifications>('/notifications', { query: { page } }),
    readNotification: (id: string) => data<ApiNotification>(`/notifications/${id}/read`, { method: 'POST' }),
    readAllNotifications: () => data<{ unread_count: number }>('/notifications/read-all', { method: 'POST' }),

    /**
     * Tell this server where to send pushes for this account. `client_ref` comes back in every
     * push as `data.account`, so a phone signed in to several servers opens the right one.
     */
    registerPush: (body: {
      token: string;
      platform: 'android' | 'ios' | null;
      device_name: string | null;
      client_ref: string;
    }) => data<{ token: string }>('/me/push-tokens', { method: 'POST', body }),

    notificationPreferences: () => data<ApiNotificationPreference[]>('/me/notification-preferences'),
    /** Only the choices given change; the server returns the whole, updated list. */
    updateNotificationPreference: (
      type: NotificationType,
      changes: Partial<Record<'in_app' | 'email' | 'push', boolean>>,
    ) =>
      data<ApiNotificationPreference[]>('/me/notification-preferences', {
        method: 'PUT',
        body: { preferences: [{ type, ...changes }] },
      }),
  };
}

export type Api = ReturnType<typeof createApi>;
