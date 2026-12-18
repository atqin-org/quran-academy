import type { AttendanceStatus, Rating } from '@/api/types';
import type { IconName } from '@/components/ui/icon';

import type { Theme } from './tokens';

/** The meaning a small coloured signal carries. Always shown with a word or an icon. */
export type Tone = 'neutral' | 'success' | 'danger' | 'warning' | 'info';

export function toneColor(theme: Theme, tone: Tone): { text: string; dot: string } {
  switch (tone) {
    case 'success':
      return { text: theme.successFg, dot: theme.success };
    case 'danger':
      return { text: theme.dangerFg, dot: theme.danger };
    case 'warning':
      return { text: theme.warningFg, dot: theme.warning };
    case 'info':
      return { text: theme.infoFg, dot: theme.info };
    case 'neutral':
      return { text: theme.fgSecondary, dot: theme.fgSubtle };
  }
}

export const STATUS_ICON: Record<AttendanceStatus, IconName> = {
  present: 'check',
  absent: 'x',
  excused: 'shieldCheck',
  late_excused: 'clock',
  kicked: 'ban',
};

export function statusColor(theme: Theme, status: AttendanceStatus): { text: string; dot: string } {
  switch (status) {
    case 'present':
      return { text: theme.presentFg, dot: theme.present };
    case 'absent':
      return { text: theme.absentFg, dot: theme.absent };
    case 'excused':
      return { text: theme.excusedFg, dot: theme.excused };
    case 'late_excused':
      return { text: theme.lateFg, dot: theme.late };
    case 'kicked':
      return { text: theme.kickedFg, dot: theme.kicked };
  }
}

export function ratingColor(theme: Theme, rating: Rating): string {
  switch (rating) {
    case 'great':
      return theme.ratingGreat;
    case 'good':
      return theme.ratingGood;
    case 'mid':
      return theme.ratingMid;
    case 'bad':
      return theme.ratingBad;
    case 'not_memorized':
      return theme.ratingNotMemorized;
  }
}
