import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

/** The look of a switch. The whole row around it is the touch target. */
export function SwitchMark({ on }: { on: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.track,
        { backgroundColor: on ? theme.inverse : theme.borderStrong, alignItems: on ? 'flex-end' : 'flex-start' },
      ]}>
      <View style={[styles.knob, { backgroundColor: on ? theme.inverseForeground : '#ffffff' }]} />
    </View>
  );
}

export function CheckMark({ on, children }: { on: boolean; children?: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.box,
        { backgroundColor: on ? theme.inverse : theme.background, borderColor: on ? theme.inverse : theme.borderStrong },
      ]}>
      {on ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 44,
    height: 26,
    borderRadius: 13,
    padding: 3,
    justifyContent: 'center',
  },
  knob: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
