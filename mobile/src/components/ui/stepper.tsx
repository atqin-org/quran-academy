import { Pressable, StyleSheet, View } from 'react-native';

import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon, type IconName } from './icon';
import { Txt } from './txt';

type ValueStepperProps = {
  /** The chosen value, or null to show the placeholder. */
  value: string | null;
  hint?: string;
  /** Opening words of the chosen hizb or thumn, set in the Quran font. Shown instead of the hint. */
  verse?: string | null;
  placeholder?: string;
  /** Null when there is nothing before or after. */
  onPrevious: (() => void) | null;
  onNext: (() => void) | null;
  /** Opens the full list. */
  onPress: () => void;
  previousLabel: string;
  nextLabel: string;
  testID?: string;
};

/** "‹  الحزب 52 · الثمن 8  ›": step by one, or tap the value to pick from a list. */
export function ValueStepper({
  value,
  hint,
  verse,
  placeholder = 'اختر',
  onPrevious,
  onNext,
  onPress,
  previousLabel,
  nextLabel,
  testID,
}: ValueStepperProps) {
  const theme = useTheme();
  const step = (icon: IconName, label: string, action: (() => void) | null, id?: string) => (
    <Pressable
      onPress={action ?? undefined}
      disabled={!action}
      style={({ pressed }) => [styles.step, { backgroundColor: pressed ? theme.subtleStrong : theme.subtle }]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !action }}
      accessibilityLabel={label}
      testID={id}>
      <Icon name={icon} size={18} color={action ? theme.foreground : theme.disabledForeground} strokeWidth={2} />
    </Pressable>
  );
  return (
    <View style={[styles.stepper, { borderColor: theme.borderStrong, backgroundColor: theme.background }]}>
      {step('chevronRight', previousLabel, onPrevious, testID && `${testID}-previous`)}
      <Pressable
        onPress={onPress}
        style={styles.value}
        accessibilityRole="button"
        accessibilityLabel={value ?? placeholder}
        testID={testID}>
        <Txt variant="bodyLg" lh={22} weight={value ? 600 : 400} color={value ? theme.foreground : theme.fgSubtle} align="center">
          {value ?? placeholder}
        </Txt>
        {verse ? (
          <Txt font="quran" size={15} lh={30} color={theme.fgMuted} align="center" numberOfLines={1}>
            {verse}
          </Txt>
        ) : hint ? (
          <Txt variant="bodyXs" lh={18} color={theme.fgMuted} align="center" numberOfLines={1}>
            {hint}
          </Txt>
        ) : null}
      </Pressable>
      {step('chevronLeft', nextLabel, onNext, testID && `${testID}-next`)}
    </View>
  );
}

type CounterProps = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  color?: string;
};

export function Counter({ value, min, max, onChange, color }: CounterProps) {
  const theme = useTheme();
  const button = (icon: IconName, label: string, next: number) => {
    const disabled = next < min || next > max;
    return (
      <Pressable
        onPress={() => onChange(next)}
        disabled={disabled}
        style={({ pressed }) => [
          styles.count,
          { backgroundColor: pressed ? theme.subtle : theme.background, borderColor: theme.border },
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        accessibilityLabel={label}>
        <Icon name={icon} size={18} color={disabled ? theme.disabledForeground : theme.foreground} />
      </Pressable>
    );
  };
  return (
    <View style={styles.counter}>
      {button('plus', 'زيادة', value + 1)}
      <Txt variant="numMd" color={color} align="center" style={styles.number}>
        {value}
      </Txt>
      {button('minus', 'إنقاص', value - 1)}
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  step: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  value: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  count: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  number: {
    minWidth: 28,
  },
});
