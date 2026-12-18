import { Pressable, StyleSheet, View } from 'react-native';

import { radius } from '@/theme/tokens';
import { toneColor, type Tone } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

import { Icon, type IconName } from './icon';
import { Txt } from './txt';

type BannerProps = {
  icon: IconName;
  title: string;
  text?: string;
  tone?: Tone;
  action?: string;
  onAction?: () => void;
  testID?: string;
  actionTestID?: string;
};

/** Grey notice at the top of a screen or form, with an optional action. */
export function Banner({ icon, title, text, tone = 'neutral', action, onAction, testID, actionTestID }: BannerProps) {
  const theme = useTheme();
  return (
    <View
      style={[styles.banner, { backgroundColor: theme.subtle, borderColor: theme.border }]}
      accessibilityLiveRegion="polite"
      testID={testID}>
      <Icon name={icon} size={20} color={tone === 'neutral' ? theme.foreground : toneColor(theme, tone).dot} />
      <View style={styles.text}>
        <Txt weight={600}>{title}</Txt>
        {text ? (
          <Txt variant="bodyXs" color={theme.fgMuted}>
            {text}
          </Txt>
        ) : null}
      </View>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button" testID={actionTestID}>
          <Txt weight={600}>{action}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  text: {
    flex: 1,
  },
});
