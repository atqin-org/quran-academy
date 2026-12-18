import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/use-theme';

import { ltr, Txt } from './txt';

type ProgressBarProps = {
  /** 0–100. Fills from the right. */
  percent: number;
  color?: string;
  height?: number;
};

export function ProgressBar({ percent, color, height = 6 }: ProgressBarProps) {
  const theme = useTheme();
  const value = Math.min(100, Math.max(0, percent));
  return (
    <View
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: theme.progressTrack }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }}>
      <View
        style={{
          width: `${value}%`,
          height,
          borderRadius: height / 2,
          backgroundColor: color ?? theme.progressHifdh,
        }}
      />
    </View>
  );
}

type QuranProgressProps = { kind: 'hifdh' | 'tikrar'; hizbs: number; percent: number };

/** "حفظ  27/60 ▬▬▬  45%" */
export function QuranProgress({ kind, hizbs, percent }: QuranProgressProps) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Txt variant="bodySm" color={theme.fgSecondary} style={styles.label}>
        {kind === 'hifdh' ? 'حفظ' : 'تكرار'}
      </Txt>
      <Txt variant="bodyXs" color={theme.fgMuted} style={styles.count}>
        {ltr(`${hizbs} / 60`)}
      </Txt>
      <View style={styles.fill}>
        <ProgressBar percent={percent} color={kind === 'hifdh' ? theme.progressHifdh : theme.progressTikrar} />
      </View>
      <Txt variant="numSm" align="end" style={styles.percent}>
        {`${Math.round(percent)}%`}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  label: {
    width: 36,
  },
  count: {
    width: 46,
  },
  fill: {
    flex: 1,
  },
  percent: {
    width: 40,
  },
});
