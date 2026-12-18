import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { Icon } from './icon';
import { Txt } from './txt';

type StepsProps = {
  steps: string[];
  /** Index of the current step. */
  current: number;
  /** Finished steps can be tapped to go back to them. */
  onSelect?: (index: number) => void;
};

export function Steps({ steps, current, onSelect }: StepsProps) {
  const theme = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: theme.subtle }]}>
      {steps.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <Fragment key={label}>
            {index > 0 ? (
              <View style={[styles.line, { backgroundColor: index <= current ? theme.foreground : theme.borderStrong }]} />
            ) : null}
            <Pressable
              onPress={() => onSelect?.(index)}
              disabled={!done || !onSelect}
              hitSlop={8}
              style={styles.step}
              accessibilityRole="button"
              accessibilityState={{ selected: active, disabled: !done || !onSelect }}
              accessibilityLabel={label}
              testID={`step-${index + 1}`}>
              <View
                style={[
                  styles.mark,
                  done || active
                    ? { backgroundColor: theme.inverse }
                    : { borderWidth: 1.5, borderColor: theme.borderStrong, backgroundColor: theme.background },
                ]}>
                {done ? <Icon name="check" size={12} color={theme.inverseForeground} strokeWidth={3} /> : null}
                {active ? <View style={[styles.dot, { backgroundColor: theme.inverseForeground }]} /> : null}
              </View>
              <Txt size={12} lh={18} weight={active ? 600 : 400} color={done || active ? theme.foreground : theme.fgSubtle}>
                {label}
              </Txt>
            </Pressable>
          </Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mark: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  line: {
    flex: 1,
    height: 1.5,
    borderRadius: 1,
  },
});
