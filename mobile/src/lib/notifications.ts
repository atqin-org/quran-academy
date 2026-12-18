import type { Href } from 'expo-router';

import type { ApiNotification } from '@/api/types';
import type { IconName } from '@/components/ui/icon';
import type { Tone } from '@/theme/tone';

import { slashDate } from './labels';

type Described = {
  icon: IconName;
  tone: Tone;
  title: string;
  text: string;
  /** Screen that deals with it, when the app has one. */
  href: Href | null;
};

const join = (...parts: (string | number | null | undefined)[]) => parts.filter(Boolean).join(' · ');

/** Words, icon and destination for each notification type the backend sends. */
export function describeNotification({ type, data }: ApiNotification, canManagePayments: boolean): Described {
  const place = join(data.club_name, data.category_name);
  const when = data.session_date ? join(slashDate(String(data.session_date).slice(0, 10)), data.start_time) : '';
  const session: Href | null = data.id ? { pathname: '/session/[id]', params: { id: String(data.id) } } : null;

  switch (type) {
    case 'session_attendance_pending':
      return {
        icon: 'calendarCheck',
        tone: 'warning',
        title: 'حضور غير مسجّل',
        text: join(`الجلسة ${data.id}`, data.program_name, when),
        href: session,
      };
    case 'session_starting_soon':
      return {
        icon: 'calendar',
        tone: 'neutral',
        title: `الجلسة ${data.id} تبدأ ${data.start_time ?? 'قريبًا'}`,
        text: join(data.program_name, data.club_name),
        href: session,
      };
    case 'session_attendance_reminder':
      return {
        icon: 'calendarCheck',
        tone: 'neutral',
        title: 'حان وقت تسجيل الحضور',
        text: join(`الجلسة ${data.id}`, data.program_name),
        href: session,
      };
    case 'payment_overdue':
      return {
        icon: 'wallet',
        tone: 'danger',
        title: `رصيد ${data.student_name} مستحق`,
        text: join(`الرصيد: ⁦${String(data.sessions_credit).replace('-', '−')}⁩`, place),
        href: data.student_id
          ? {
              pathname: canManagePayments ? '/balance/[id]' : '/student/[id]',
              params: { id: String(data.student_id) },
            }
          : null,
      };
    case 'class_over_capacity':
      return {
        icon: 'users',
        tone: 'warning',
        title: 'تجاوز السعة الاستيعابية',
        text: join(place, data.group_name && `فوج ${data.group_name}`, `${data.current} من ${data.capacity}`),
        href: null,
      };
    case 'personnel_invite_accepted':
      return {
        icon: 'userCheck',
        tone: 'success',
        title: 'قَبِل المستخدم الدعوة',
        text: join(data.personnel_name, data.personnel_email),
        href: null,
      };
  }
}

/** "منذ 3 ساعات" relative to the server's clock, both as `YYYY-MM-DDTHH:mm:ss`. */
export function timeAgo(createdAt: string, now: number): string {
  const [date, time] = createdAt.split('T');
  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes, seconds] = time.split(':').map(Number);
  const elapsed = Math.max(0, now - Date.UTC(year, month - 1, day, hours, minutes, seconds)) / 60_000;
  if (elapsed < 1) return 'الآن';
  if (elapsed < 60) return `منذ ${Math.floor(elapsed)} د`;
  if (elapsed < 24 * 60) return `منذ ${Math.floor(elapsed / 60)} سا`;
  return slashDate(date);
}
