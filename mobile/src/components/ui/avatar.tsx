import { StyleSheet, View } from 'react-native';

import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Txt } from './txt';

const SIZES = {
  sm: { box: 36, text: 12, corner: radius.full },
  md: { box: 40, text: 13, corner: 10 },
  lg: { box: 48, text: 16, corner: radius.lg },
} as const;

/** First letters of the first and last name without the article, dotted so they do not join: "ي.ب". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends.map((word) => (word.length > 3 ? word.replace(/^ال/, '') : word).charAt(0)).join('.');
}

type AvatarProps = {
  name: string;
  size?: keyof typeof SIZES;
  tone?: 'neutral' | 'ink';
};

export function Avatar({ name, size = 'md', tone = 'neutral' }: AvatarProps) {
  const theme = useTheme();
  const { box, text, corner } = SIZES[size];
  return (
    <View
      style={[
        styles.avatar,
        {
          width: box,
          height: box,
          borderRadius: corner,
          backgroundColor: tone === 'ink' ? theme.inverse : theme.subtleStrong,
        },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Txt
        size={text}
        lh={text + 6}
        weight={500}
        color={tone === 'ink' ? theme.inverseForeground : theme.fgSecondary}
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
