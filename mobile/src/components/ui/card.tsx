import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon, type IconName } from './icon';
import { Txt } from './txt';

type CardProps = {
  children: ReactNode;
  /** Grey with a stronger border: the one card that matters most on the screen. */
  emphasis?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Card({ children, emphasis = false, onPress, accessibilityLabel, style, testID }: CardProps) {
  const theme = useTheme();
  const look: ViewStyle = {
    backgroundColor: emphasis ? theme.subtle : theme.background,
    borderColor: emphasis ? theme.borderStrong : theme.border,
  };
  if (!onPress) {
    return (
      <View style={[styles.card, look, style]} testID={testID}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, look, pressed && { backgroundColor: theme.subtle }, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}>
      {children}
    </Pressable>
  );
}

/** Rows in one card, separated by hairlines. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={[styles.group, { backgroundColor: theme.background, borderColor: theme.border }, style]}>
      {rows.map((row, index) => (
        <Fragment key={index}>
          {index > 0 ? <View style={[styles.hairline, { backgroundColor: theme.borderSubtle }]} /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

type GroupRowProps = {
  icon?: IconName;
  title: string;
  caption?: string;
  /** Text at the trailing edge. */
  value?: string;
  /** Anything else at the trailing edge. */
  trailing?: ReactNode;
  onPress?: () => void;
  testID?: string;
};

export function GroupRow({ icon, title, caption, value, trailing, onPress, testID }: GroupRowProps) {
  const theme = useTheme();
  const content = (
    <>
      {icon ? <Icon name={icon} size={20} color={theme.fgSecondary} /> : null}
      <View style={styles.rowText}>
        <Txt weight={500}>{title}</Txt>
        {caption ? (
          <Txt variant="bodyXs" color={theme.fgMuted}>
            {caption}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <Txt color={theme.fgMuted} align="end" numberOfLines={1} style={styles.value}>
          {value}
        </Txt>
      ) : null}
      {trailing}
      {onPress ? <Icon name="chevronLeft" size={18} color={theme.fgSubtle} /> : null}
    </>
  );
  return onPress ? (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.subtle }]}
      accessibilityRole="button"
      testID={testID}>
      {content}
    </Pressable>
  ) : (
    <View style={styles.row} testID={testID}>
      {content}
    </View>
  );
}

/** "label ……… value" line inside a card. */
export function InfoLine({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.info}>
      <Txt color={theme.fgMuted}>{label}</Txt>
      <Txt weight={600} align="end" style={styles.infoValue}>
        {value}
      </Txt>
    </View>
  );
}

type SectionTitleProps = {
  title: string;
  /** Text button at the trailing edge, e.g. "عرض الكل". */
  action?: string;
  onAction?: () => void;
  testID?: string;
};

export function SectionTitle({ title, action, onAction, testID }: SectionTitleProps) {
  return (
    <View style={styles.section}>
      <Txt variant="h4" accessibilityRole="header">
        {title}
      </Txt>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10} style={styles.action} accessibilityRole="button" testID={testID}>
          <Txt weight={500}>{action}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  group: {
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  hairline: {
    height: 1,
    marginHorizontal: 16,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  rowText: {
    flex: 1,
  },
  value: {
    maxWidth: '55%',
  },
  info: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  infoValue: {
    flexShrink: 1,
  },
  section: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  action: {
    paddingHorizontal: 8,
  },
});
