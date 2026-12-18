import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Txt } from '@/components/ui/txt';
import { radius } from '@/theme/tokens';
import { toneColor, type Tone } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

type CountTile = { label: string; value: number | string; color?: string };

/** Small grey tiles with a number each, sharing one row. */
export function CountTiles({ items }: { items: CountTile[] }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {items.map((item) => (
        <View key={item.label} style={[styles.tile, { backgroundColor: theme.subtle }]}>
          <Txt variant="numMd" color={item.color}>
            {item.value}
          </Txt>
          <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
            {item.label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

type MetricCardProps = { icon: IconName; value: string; label: string; tone?: Tone };

/** White card with an icon on a soft coloured chip and one large figure. */
export function MetricCard({ icon, value, label, tone = 'neutral' }: MetricCardProps) {
  const theme = useTheme();
  const tint = toneColor(theme, tone);
  return (
    <View style={[styles.metric, { backgroundColor: theme.background, borderColor: theme.border }]}>
      <View style={[styles.metricIcon, { backgroundColor: tone === 'neutral' ? theme.subtle : tint.soft }]}>
        <Icon name={icon} size={18} color={tint.text} />
      </View>
      <Txt variant="numLg" size={26}>
        {value}
      </Txt>
      <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
  },
  tile: {
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: radius.lg,
  },
  metric: {
    flex: 1,
    gap: 4,
    padding: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  metricIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    marginBottom: 4,
  },
});
