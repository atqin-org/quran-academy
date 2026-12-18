import { StyleSheet, View } from 'react-native';

import type { ApiCredits, AttendanceStatus } from '@/api/types';
import { creditsLabel, creditsTone, STATUS_LABEL } from '@/lib/labels';
import { radius } from '@/theme/tokens';
import { STATUS_ICON, statusColor, toneColor, type Tone } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

import { Icon, type IconName } from './icon';
import { Txt } from './txt';

type BadgeProps = {
  label: string;
  tone?: Tone;
  /** A coloured dot before the text; `icon` replaces it. */
  dot?: boolean;
  icon?: IconName;
  /** White instead of grey, for use on a grey card. */
  raised?: boolean;
  testID?: string;
};

/** Small grey pill. Colour is only in the text and the dot. */
export function Badge({ label, tone = 'neutral', dot = false, icon, raised = false, testID }: BadgeProps) {
  const theme = useTheme();
  const color = toneColor(theme, tone);
  return (
    <View style={[styles.badge, { backgroundColor: raised ? theme.background : theme.status }]} testID={testID}>
      {icon ? (
        <Icon name={icon} size={14} color={color.text} strokeWidth={2} />
      ) : dot ? (
        <View style={[styles.dot, { backgroundColor: color.dot }]} />
      ) : null}
      <Txt size={12} lh={16} weight={500} color={color.text} numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

export function StatusTag({ status }: { status: AttendanceStatus }) {
  const theme = useTheme();
  const color = statusColor(theme, status);
  return (
    <View style={[styles.badge, { backgroundColor: theme.status }]}>
      <Icon name={STATUS_ICON[status]} size={14} color={color.text} strokeWidth={2.25} />
      <Txt size={12} lh={16} weight={500} color={color.text}>
        {STATUS_LABEL[status]}
      </Txt>
    </View>
  );
}

/** A student's remaining sessions: grey when fine, coloured when running out, finished or owed. */
export function CreditsBadge({ credits }: { credits: ApiCredits | undefined }) {
  if (!credits) return null;
  const tone = creditsTone(credits);
  return <Badge label={creditsLabel(credits)} tone={tone} dot={tone !== 'neutral'} />;
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
