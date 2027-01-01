import type { ApiProgram, ApiSession, ProgramInput } from '@/api/types';
import { slashDate, wallClock } from '@/lib/labels';

/** The week as the form shows it, Saturday first. `value` is what the server stores. */
export const DAYS = [
  { value: 'Sat', label: 'السبت' },
  { value: 'Sun', label: 'الأحد' },
  { value: 'Mon', label: 'الإثنين' },
  { value: 'Tue', label: 'الثلاثاء' },
  { value: 'Wed', label: 'الأربعاء' },
  { value: 'Thu', label: 'الخميس' },
  { value: 'Fri', label: 'الجمعة' },
];

/** `Date.getUTCDay()` → the server's day key. */
const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_MS = 86_400_000;
/** A schedule longer than this is a typing mistake (a wrong year), not a program. */
const MAX_DAYS = 366 * 3;

/** Older programs were saved with full day names. */
export const dayKey = (name: string) => name.slice(0, 3);

/** "السبت، الثلاثاء" in week order. */
export function daysLabel(days: string[] | undefined): string {
  const keys = new Set((days ?? []).map(dayKey));
  return DAYS.filter((day) => keys.has(day.value))
    .map((day) => day.label)
    .join('، ');
}

/** "الأشبال · نادي الرياض · الفوج أ" */
export function programAudience(program: ApiProgram): string {
  return [program.category?.name, program.club?.name, program.group ? `الفوج ${program.group.name}` : null]
    .filter(Boolean)
    .join(' · ');
}

/** "05/09/2026 إلى 18/12/2026", or null when the server did not send the dates. */
export function programPeriod(program: ApiProgram): string | null {
  return program.start_date && program.end_date
    ? `${slashDate(program.start_date)} إلى ${slashDate(program.end_date)}`
    : null;
}

/** 05092026 → 05/09/2026, while typing. */
export function formatDate(digits: string): string {
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join('/');
}

/** YYYY-MM-DD, or null when the digits are not a real date. */
export function toDate(digits: string): string | null {
  if (digits.length !== 8) return null;
  const [day, month, year] = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)];
  const value = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const iso = `${year}-${month}-${day}`;
  return !Number.isNaN(value.getTime()) && value.toISOString().slice(0, 10) === iso ? iso : null;
}

/** 2026-09-05 → 05092026 */
export function dateDigits(iso: string | null | undefined): string {
  if (!iso) return '';
  const [year, month, day] = iso.slice(0, 10).split('-');
  return `${day}${month}${year}`;
}

/** 0830 → 08:30, while typing. */
export function formatTime(digits: string): string {
  return digits.length <= 2 ? digits : `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
}

/** HH:mm, or null when the digits are not a time of day. */
export function toTime(digits: string): string | null {
  if (digits.length !== 4) return null;
  const [hours, minutes] = [Number(digits.slice(0, 2)), Number(digits.slice(2))];
  return hours < 24 && minutes < 60 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : null;
}

export const timeDigits = (time: string | null | undefined) => (time ?? '').replace(/\D/g, '').slice(0, 4);

/** Empty is allowed (a session without a fixed time); anything typed must be a full time. */
export function timeError(digits: string): string | undefined {
  return digits === '' || toTime(digits) ? undefined : 'اكتب الساعة ثم الدقائق، مثال: 08:30';
}

/** One planned session in the review step. */
export type DraftSession = {
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  start: string | null;
  end: string | null;
  /** Switched off sessions are not sent. */
  enabled: boolean;
  /** Already saved with the program being edited. */
  existing: boolean;
  /** Completed or with attendance: the server keeps it whatever is sent. */
  locked: boolean;
};

/** The form while it is being filled in. */
export type ProgramDraft = {
  name: string;
  subject_id: number | null;
  club_id: number | null;
  category_id: number | null;
  group_id: number | null;
  /** Digits typed so far, shown as DD/MM/YYYY. */
  start: string;
  end: string;
  days: string[];
  /** Digits typed so far, shown as HH:MM. The time new sessions get. */
  startTime: string;
  endTime: string;
  sessions: DraftSession[];
};

export type DraftErrors = Record<string, string | undefined>;

export const BLANK_DRAFT: ProgramDraft = {
  name: '',
  subject_id: null,
  club_id: null,
  category_id: null,
  group_id: null,
  start: '',
  end: '',
  days: [],
  startTime: '0800',
  endTime: '1000',
  sessions: [],
};

const isLocked = (session: ApiSession) => session.status === 'completed' || (session.attendance_count ?? 0) > 0;

export function draftFrom(program: ApiProgram): ProgramDraft {
  const sessions = (program.sessions ?? []).map((session) => ({
    date: session.session_date,
    start: session.start_time,
    end: session.end_time,
    enabled: true,
    existing: true,
    locked: isLocked(session),
  }));
  const timed = sessions.find((session) => session.start);
  return {
    name: program.name,
    subject_id: program.subject?.id ?? null,
    club_id: program.club?.id ?? null,
    category_id: program.category?.id ?? null,
    group_id: program.group?.id ?? null,
    start: dateDigits(program.start_date),
    end: dateDigits(program.end_date),
    days: (program.days_of_week ?? []).map(dayKey),
    startTime: timed ? timeDigits(timed.start) : BLANK_DRAFT.startTime,
    endTime: timed ? timeDigits(timed.end) : BLANK_DRAFT.endTime,
    sessions,
  };
}

/**
 * One session on every chosen day of the period. A day that is already planned keeps its time and its
 * switch; a saved session outside the new schedule is dropped unless it is locked.
 */
export function generateSessions(draft: ProgramDraft): DraftSession[] {
  const [start, end] = [toDate(draft.start), toDate(draft.end)];
  if (!start || !end || draft.days.length === 0) return draft.sessions;
  const [from, to] = [wallClock(start), wallClock(end)];
  if (to < from || (to - from) / DAY_MS > MAX_DAYS) return draft.sessions;

  const planned = new Map(draft.sessions.map((session) => [session.date, session]));
  const next: DraftSession[] = [];
  for (let at = from; at <= to; at += DAY_MS) {
    const day = new Date(at);
    if (!draft.days.includes(DAY_KEYS[day.getUTCDay()])) continue;
    const date = day.toISOString().slice(0, 10);
    next.push(
      planned.get(date) ?? {
        date,
        start: toTime(draft.startTime),
        end: toTime(draft.endTime),
        enabled: true,
        existing: false,
        locked: false,
      },
    );
  }
  const dates = new Set(next.map((session) => session.date));
  const kept = draft.sessions.filter((session) => session.locked && !dates.has(session.date));
  return [...next, ...kept].sort((a, b) => a.date.localeCompare(b.date));
}

/** The server checks everything again; this only saves a round trip for what is plainly missing. */
export function checkStep(draft: ProgramDraft, step: number): DraftErrors {
  const errors: DraftErrors = {};
  if (step === 0) {
    if (!draft.name.trim()) errors.name = 'اسم البرنامج مطلوب';
    if (!draft.subject_id) errors.subject_id = 'المادة مطلوبة';
    if (!draft.club_id) errors.club_id = 'النادي مطلوب';
    if (!draft.category_id) errors.category_id = 'الفئة مطلوبة';
  }
  if (step === 1) {
    const [start, end] = [toDate(draft.start), toDate(draft.end)];
    if (!start) errors.start_date = 'اكتب اليوم ثم الشهر ثم السنة';
    if (!end) errors.end_date = 'اكتب اليوم ثم الشهر ثم السنة';
    else if (start && end < start) errors.end_date = 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية';
    else if (start && (wallClock(end) - wallClock(start)) / DAY_MS > MAX_DAYS) errors.end_date = 'المدة طويلة جدًا. تحقّق من السنة.';
    if (draft.days.length === 0) errors.days_of_week = 'اختر يومًا واحدًا على الأقل';
    errors.start_time = timeError(draft.startTime);
    errors.end_time = timeError(draft.endTime);
  }
  if (step === 2) {
    if (!draft.sessions.some((session) => session.enabled)) errors.sessions = 'يحتاج البرنامج إلى حصة واحدة على الأقل';
  }
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

/** The step a field of the API belongs to. */
export function stepOf(field: string): number {
  if (/^sessions/.test(field)) return 2;
  if (/^(start_date|end_date|days_of_week|start_time|end_time)/.test(field)) return 1;
  return 0;
}

export function toInput(draft: ProgramDraft): ProgramInput {
  return {
    name: draft.name.trim(),
    subject_id: draft.subject_id!,
    club_id: draft.club_id!,
    category_id: draft.category_id!,
    group_id: draft.group_id,
    start_date: toDate(draft.start) ?? '',
    end_date: toDate(draft.end) ?? '',
    days_of_week: DAYS.filter((day) => draft.days.includes(day.value)).map((day) => day.value),
    sessions: draft.sessions
      .filter((session) => session.enabled)
      .map((session) => ({ date: session.date, start_time: session.start, end_time: session.end })),
  };
}
