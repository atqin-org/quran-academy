import type { AttendanceStatus, Rating } from '@/api/types';
import type { IconName } from '@/components/ui/icon';

import type { Theme } from './tokens';

/** The meaning a small coloured signal carries. Always shown with a word or an icon. */
export type Tone = 'neutral' | 'success' | 'danger' | 'warning' | 'info';

/** `soft` is a tinted surface for an icon chip or initials: decoration, never the only signal. */
export function toneColor(theme: Theme, tone: Tone): { text: string; dot: string; soft: string } {
  switch (tone) {
    case 'success':
      return { text: theme.successFg, dot: theme.success, soft: theme.successSoft };
    case 'danger':
      return { text: theme.dangerFg, dot: theme.danger, soft: theme.dangerSoft };
    case 'warning':
      return { text: theme.warningFg, dot: theme.warning, soft: theme.warningSoft };
    case 'info':
      return { text: theme.infoFg, dot: theme.info, soft: theme.infoSoft };
    case 'neutral':
      return { text: theme.fgSecondary, dot: theme.fgSubtle, soft: theme.subtleStrong };
  }
}

const NAME_TONES: Tone[] = ['info', 'success', 'warning', 'neutral'];

/**
 * The same soft colour for the same name every time, so a person is easy to spot in a list.
 * Never red. Uses the website's formula (`nameTint` in `lib/domain.ts`), so the colours agree.
 */
export function nameTone(name: string): Tone {
  let sum = 0;
  for (const letter of name.trim()) sum = (sum * 31 + letter.codePointAt(0)!) % 9973;
  return NAME_TONES[sum % NAME_TONES.length];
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
