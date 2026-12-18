import type { UserRole } from '@/api/types';
import type { IconName } from '@/components/ui/icon';

export type TabName = 'index' | 'payments' | 'students' | 'stats' | 'settings';

const TAB: Record<TabName, { label: string; icon: IconName }> = {
  index: { label: 'الحصص', icon: 'calendar' },
  payments: { label: 'المدفوعات', icon: 'wallet' },
  students: { label: 'الطلاب', icon: 'users' },
  stats: { label: 'الإحصاء', icon: 'chart' },
  settings: { label: 'الإعدادات', icon: 'settings' },
};

/**
 * What each role sees first. This is layout only: what a user may do is decided by the
 * server. Assistants and supervisors keep the sessions tab, since the server lets them
 * record attendance.
 */
const TABS: Record<UserRole, TabName[]> = {
  teacher: ['index', 'students', 'stats', 'settings'],
  staff: ['payments', 'students', 'index', 'settings'],
  moderator: ['payments', 'students', 'index', 'settings'],
  admin: ['index', 'payments', 'students', 'stats', 'settings'],
};

export function tabsFor(role: UserRole): { name: TabName; label: string; icon: IconName }[] {
  return TABS[role].map((name) => ({ name, ...TAB[name] }));
}

/** Whether the app offers registering students and taking payments. */
export function managesStudents(role: UserRole): boolean {
  return role !== 'teacher';
}
