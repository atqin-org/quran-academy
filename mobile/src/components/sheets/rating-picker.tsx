import { Pressable, StyleSheet, View } from 'react-native';

import type { Rating } from '@/api/types';
import { FieldShell } from '@/components/ui/input';
import { Txt } from '@/components/ui/txt';
import { RATING_LABEL } from '@/lib/labels';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const ROWS: Rating[][] = [
  ['great', 'good', 'mid'],
  ['bad', 'not_memorized'],
];

type RatingPickerProps = {
  value: Rating | null;
  /** Pressing the chosen rating again clears it: a rating is optional. */
  onChange: (value: Rating | null) => void;
};

export function RatingPicker({ value, onChange }: RatingPickerProps) {
  const theme = useTheme();
  return (
    <FieldShell label="التقييم">
      <View style={styles.rows}>
        {ROWS.map((row) => (
          <View key={row[0]} style={styles.row}>
            {row.map((rating) => {
              const active = rating === value;
              return (
                <Pressable
                  key={rating}
                  onPress={() => onChange(active ? null : rating)}
                  style={[
                    styles.option,
                    active
                      ? { backgroundColor: theme.subtle, borderColor: theme.ring, borderWidth: 1.5 }
                      : { backgroundColor: theme.background, borderColor: theme.border },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  testID={`rating-${rating}`}>
                  <Txt weight={active ? 600 : 400} color={active ? theme.foreground : theme.fgSecondary} align="center">
                    {RATING_LABEL[rating]}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </FieldShell>
  );
}

const styles = StyleSheet.create({
  rows: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  option: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
  },
});
