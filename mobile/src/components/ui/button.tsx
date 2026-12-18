import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon, type IconName } from './icon';
import { Txt } from './txt';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dangerGhost';

const HEIGHT = { sm: 36, md: 44, lg: 48 } as const;

type Look = { fill: string; pressed: string; text: string; border: string };

function lookOf(theme: Theme, variant: ButtonVariant): Look {
  const none = 'transparent';
  switch (variant) {
    case 'primary':
      return { fill: theme.primary, pressed: theme.primaryHover, text: theme.primaryForeground, border: none };
    case 'secondary':
      return { fill: theme.secondary, pressed: theme.secondaryHover, text: theme.secondaryForeground, border: none };
    case 'outline':
      return { fill: theme.background, pressed: theme.subtle, text: theme.foreground, border: theme.border };
    case 'ghost':
      return { fill: none, pressed: theme.subtle, text: theme.foreground, border: none };
    case 'danger':
      return {
        fill: theme.destructive,
        pressed: theme.destructiveHover,
        text: theme.destructiveForeground,
        border: none,
      };
    case 'dangerGhost':
      return { fill: none, pressed: theme.subtle, text: theme.dangerFg, border: none };
  }
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: keyof typeof HEIGHT;
  /** Drawn on the leading (right) side of the label. */
  icon?: IconName;
  /** Shows a spinner in place of the icon and ignores presses. */
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  accessibilityLabel,
  style,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const look = lookOf(theme, variant);
  const text = disabled ? theme.disabledForeground : look.text;
  const bare = variant === 'ghost' || variant === 'dangerGhost';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          height: HEIGHT[size],
          paddingHorizontal: size === 'sm' ? 12 : 16,
          backgroundColor: disabled && !bare ? theme.disabled : pressed ? look.pressed : look.fill,
          borderColor: disabled ? 'transparent' : look.border,
        },
        style,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}>
      {loading ? (
        <ActivityIndicator size="small" color={text} />
      ) : icon ? (
        <Icon name={icon} size={size === 'sm' ? 16 : 20} color={text} />
      ) : null}
      <Txt
        weight={500}
        size={size === 'sm' ? 13 : size === 'md' ? 14 : 16}
        lh={24}
        color={text}
        align="center"
        numberOfLines={1}>
        {label}
      </Txt>
    </Pressable>
  );
}

type IconButtonProps = {
  icon: IconName;
  /** Read by assistive tech; the button has no visible text. */
  label: string;
  onPress: () => void;
  variant?: 'outline' | 'secondary' | 'ghost';
  size?: keyof typeof HEIGHT;
  disabled?: boolean;
  testID?: string;
};

export function IconButton({
  icon,
  label,
  onPress,
  variant = 'outline',
  size = 'md',
  disabled = false,
  testID,
}: IconButtonProps) {
  const theme = useTheme();
  const look = lookOf(theme, variant);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={size === 'sm' ? 4 : 0}
      style={({ pressed }) => [
        styles.button,
        {
          width: HEIGHT[size],
          height: HEIGHT[size],
          backgroundColor: pressed ? look.pressed : look.fill,
          borderColor: look.border,
        },
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
      testID={testID}>
      <Icon name={icon} size={20} color={disabled ? theme.disabledForeground : look.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
});
