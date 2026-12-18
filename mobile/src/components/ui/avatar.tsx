import { StyleSheet, View } from 'react-native';

import { radius } from '@/theme/tokens';
import { nameTone, toneColor } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

import { Txt } from './txt';

export const AVATAR_SIZES = {
  sm: { box: 36, text: 12, corner: radius.full },
  md: { box: 40, text: 13, corner: 10 },
  lg: { box: 48, text: 16, corner: radius.lg },
} as const;

export type AvatarSize = keyof typeof AVATAR_SIZES;

/** First letters of the first and last name without the article, dotted so they do not join: "ي.ب". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends.map((word) => (word.length > 3 ? word.replace(/^ال/, '') : word).charAt(0)).join('.');
}

type AvatarProps = {
  name: string;
  size?: AvatarSize;
  tone?: 'neutral' | 'ink';
};

export function Avatar({ name, size = 'md', tone = 'neutral' }: AvatarProps) {
  const theme = useTheme();
  const { box, text, corner } = AVATAR_SIZES[size];
  const tint = toneColor(theme, nameTone(name));
  return (
    <View
      style={[
        styles.avatar,
        {
          width: box,
          height: box,
          borderRadius: corner,
          backgroundColor: tone === 'ink' ? theme.inverse : tint.soft,
        },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Txt
        size={text}
        lh={text + 6}
        weight={500}
        color={tone === 'ink' ? theme.inverseForeground : tint.text}
        align="center">
        {initials(name)}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
