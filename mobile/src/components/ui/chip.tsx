import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { radius } from '@/theme/tokens';
import { useIsDark, useTheme } from '@/theme/use-theme';

import { Txt } from './txt';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  count?: number;
  disabled?: boolean;
  testID?: string;
};

export function Chip({ label, selected, onPress, count, disabled = false, testID }: ChipProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.inverse : theme.background,
          borderColor: selected ? theme.inverse : theme.border,
        },
        disabled && styles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={count === undefined ? label : `${label}، ${count}`}
      testID={testID}>
      <Txt weight={500} lh={20} color={selected ? theme.inverseForeground : theme.fgSecondary} numberOfLines={1}>
        {label}
      </Txt>
      {count === undefined ? null : (
        <View style={[styles.count, { backgroundColor: selected ? theme.fgSecondary : theme.subtle }]}>
          <Txt size={12} lh={16} weight={500} color={selected ? theme.inverseForeground : theme.fgMuted}>
            {count}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

/** Chips on one line that scrolls sideways, out to the screen edges. */
export function ChipRow({ children, inset = 16 }: { children: ReactNode; inset?: number }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.row, { marginHorizontal: -inset }]}
      contentContainerStyle={[styles.rowContent, { paddingHorizontal: inset }]}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

type SegmentedProps<T extends string> = {
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
};

export function Segmented<T extends string>({ options, value, onChange, testID }: SegmentedProps<T>) {
  const theme = useTheme();
  const raised = useIsDark() ? theme.subtleStrong : theme.background;
  return (
    <View style={[styles.track, { backgroundColor: theme.subtle }]} testID={testID}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            disabled={option.disabled}
            style={[
              styles.segment,
              selected && { backgroundColor: raised, borderColor: theme.border },
              option.disabled && styles.disabled,
            ]}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: option.disabled }}
            testID={testID ? `${testID}-${option.value}` : undefined}>
            <Txt weight={500} lh={20} color={selected ? theme.foreground : theme.fgMuted} align="center" numberOfLines={1}>
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  count: {
    minWidth: 22,
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  disabled: {
    opacity: 0.5,
  },
  row: {
    flexGrow: 0,
  },
  rowContent: {
    gap: 8,
  },
  track: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.lg,
  },
  segment: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
});
