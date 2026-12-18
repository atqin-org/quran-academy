import type { ApiCredits, ApiMemorization, ApiSession, ApiSessionStudent, AttendanceStatus, Rating, UserRole } from '@/api/types';
import type { Tone } from '@/theme/tone';

/** Ratings in the order the backend's own UI lists them, best first. */
export const RATINGS: Rating[] = ['great', 'good', 'mid', 'bad', 'not_memorized'];

export const RATING_LABEL: Record<Rating, string> = {
  great: 'جيد جدًا',
  good: 'جيد',
  mid: 'متوسط',
  bad: 'ضعيف',
  not_memorized: 'لم يحفظ',
};

export const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: 'حاضر',
  absent: 'غائب',
  excused: 'غائب بعذر',
  late_excused: 'متأخر',
  kicked: 'مطرود',
};

/** Statuses in the order they are offered, with the short word that fits under an icon. */
export const STATUS_CHOICES: { status: AttendanceStatus; label: string }[] = [
  { status: 'present', label: 'حاضر' },
  { status: 'absent', label: 'غائب' },
  { status: 'excused', label: 'معذور' },
  { status: 'late_excused', label: 'متأخر' },
  { status: 'kicked', label: 'مطرود' },
];

/** Statuses that ask the teacher for a reason. It is always optional. */
export const REASON_FIELD: Partial<Record<AttendanceStatus, { label: string; placeholder: string }>> = {
  excused: { label: 'سبب الغياب (اختياري)', placeholder: 'مثال: مرض، سفر' },
  late_excused: { label: 'سبب التأخر (اختياري)', placeholder: 'مثال: ازدحام، ظرف طارئ' },
  kicked: { label: 'سبب الطرد (اختياري)', placeholder: 'اكتب سبب الطرد' },
};

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'مشرف عام',
  moderator: 'مشرف',
  staff: 'مساعد',
  teacher: 'معلم',
};

/** Arabic counted noun: 1, 2, 3–10 and 11+ each take their own form. */
export function counted(count: number, forms: { one: string; two: string; few: string; many: string }): string {
  if (count === 1) return forms.one;
  if (count === 2) return forms.two;
  return count >= 3 && count <= 10 ? `${count} ${forms.few}` : `${count} ${forms.many}`;
}

export const sessionsCount = (count: number) =>
  counted(count, { one: 'حصة واحدة', two: 'حصتان', few: 'حصص', many: 'حصة' });

export const studentsCount = (count: number) =>
  counted(count, { one: 'طالب واحد', two: 'طالبان', few: 'طلاب', many: 'طالبًا' });

export const monthsCount = (count: number) =>
  counted(count, { one: 'شهر', two: 'شهران', few: 'أشهر', many: 'شهرًا' });

/** At or below this many sessions the balance is drawn in orange. Nothing else depends on it. */
const LOW_CREDITS = 2;

/** `credits` is missing when an older server answers: no colour and no label then. */
export function creditsTone(credits: ApiCredits | undefined): Tone {
  if (!credits) return 'neutral';
  if (credits.unlimited || credits.remaining === null) return 'info';
  if (credits.remaining <= 0) return 'danger';
  return credits.remaining <= LOW_CREDITS ? 'warning' : 'neutral';
}

export function creditsLabel(credits: ApiCredits | undefined): string {
  if (!credits) return '';
  const { remaining } = credits;
  if (credits.unlimited || remaining === null) return 'معفى';
  if (remaining < 0) return `مستحق ⁦−${Math.abs(remaining)}⁩`;
  if (remaining === 0) return 'نفد الرصيد';
  return sessionsCount(remaining);
}

export function money(value: number): string {
  return `⁦${Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')}⁩ د.ج`;
}

/** The hizb the student has reached in their current direction, or null when nothing is memorized. */
export function currentHizb(memorization: ApiMemorization): number | null {
  return memorization.direction === 'ascending' ? memorization.last_hizb_ascending : memorization.last_hizb_descending;
}

export const DIRECTION_LABEL = { descending: 'تنازلي (60 ← 1)', ascending: 'تصاعدي (1 ← 60)' } as const;

/** The backend only accepts memorization for a student marked present or late. */
export function canRecordMemorization(student: ApiSessionStudent): boolean {
  const status = student.attendance?.status;
  return !student.is_deleted && (status === 'present' || status === 'late_excused');
}

/** Hizb numbers inside the student's memorized envelope, ascending. Repetition is limited to these. */
export function memorizedHizbs(student: ApiSessionStudent): number[] {
  const { last_hizb_ascending: up, last_hizb_descending: down } = student.memorization;
  const numbers: number[] = [];
  for (let number = 1; number <= 60; number += 1) {
    if ((up !== null && number <= up) || (down !== null && number >= down)) numbers.push(number);
  }
  return numbers;
}

export function studentName(student: { first_name: string; last_name: string }): string {
  return `${student.first_name} ${student.last_name}`.trim();
}

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const MONTHS = [
  'جانفي',
  'فيفري',
  'مارس',
  'أفريل',
  'ماي',
  'جوان',
  'جويلية',
  'أوت',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

/** 2026-11-28 → { day: '28', month: 'نوفمبر' } */
export function dateParts(date: string): { day: string; month: string } {
  const [, month, day] = date.split('-');
  return { day: day.slice(0, 2), month: MONTHS[Number(month) - 1] ?? '' };
}

export function weekday(date: string): string {
  return WEEKDAYS[new Date(wallClock(date.slice(0, 10))).getUTCDay()];
}

/** "السبت 28 نوفمبر" for a comparable wall-clock number. */
export function longDay(now: number): string {
  const value = new Date(now);
  return `${WEEKDAYS[value.getUTCDay()]} ${value.getUTCDate()} ${MONTHS[value.getUTCMonth()]}`;
}

/**
 * Server dates and times are wall-clock values in the server's timezone. They
 * are compared as plain numbers (parsed as if UTC) so the phone's own timezone
 * never enters into it.
 */
export function wallClock(date: string, time = '00:00:00'): number {
  const [year, month, day] = date.split('-').map(Number);
  const [hours = 0, minutes = 0, seconds = 0] = time.split(':').map(Number);
  return Date.UTC(year, month - 1, day, hours, minutes, seconds);
}

/** `2026-08-16T14:00:00` → comparable number. */
export function serverClock(serverTime: string): number {
  const [date, time] = serverTime.split('T');
  return wallClock(date, time);
}

/** Today's date (YYYY-MM-DD) on the phone, shifted by `days`. Only used to bound list requests. */
export function deviceDate(days = 0): string {
  const value = new Date();
  value.setDate(value.getDate() + days);
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

/** "اليوم", "أمس", "غداً" or the weekday name, relative to the server's clock. */
export function dayLabel(date: string, now: number): string {
  const today = new Date(now);
  const midnight = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const days = Math.round((wallClock(date) - midnight) / 86_400_000);
  if (days === 0) return 'اليوم';
  if (days === -1) return 'أمس';
  if (days === 1) return 'غداً';
  return WEEKDAYS[new Date(wallClock(date)).getUTCDay()];
}

/** 2026-08-16 → 16/08/2026 */
export function slashDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}



export type SessionPhase = 'live' | 'next' | 'upcoming' | 'past';

/** A session with no times is treated as lasting its whole day. */
function sessionWindow(session: ApiSession): [number, number] {
  const start = wallClock(session.session_date, session.start_time ?? '00:00');
  const end = wallClock(session.session_date, session.end_time ?? '23:59:59');
  return [start, Math.max(start, end)];
}

export function sessionStart(session: ApiSession): number {
  return sessionWindow(session)[0];
}

/** Where each session sits relative to the server's clock; the earliest future one is `next`. */
export function sessionPhases(list: ApiSession[], now: number): Map<number, SessionPhase> {
  const phases = new Map<number, SessionPhase>();
  const future: ApiSession[] = [];
  for (const session of list) {
    const [start, end] = sessionWindow(session);
    if (end < now) phases.set(session.id, 'past');
    else if (start <= now) phases.set(session.id, 'live');
    else future.push(session);
  }
  future.sort((a, b) => sessionStart(a) - sessionStart(b) || a.id - b.id);
  future.forEach((session, index) => phases.set(session.id, index === 0 ? 'next' : 'upcoming'));
  return phases;
}

/** "16:30 إلى 18:30", or a label for an all-day session. */
export function timeRange(session: ApiSession): string {
  if (!session.start_time) return 'طوال اليوم';
  return session.end_time ? `${session.start_time} إلى ${session.end_time}` : session.start_time;
}

/** The phone's current wall-clock time as a comparable number, for when no server time is at hand. */
export function deviceClock(): number {
  const value = new Date();
  return value.getTime() - value.getTimezoneOffset() * 60_000;
}
