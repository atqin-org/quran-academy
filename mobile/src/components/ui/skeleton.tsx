import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View, type DimensionValue } from 'react-native';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

function usePulse(): Animated.Value {
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) return;
    const native = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: 600, useNativeDriver: native }),
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduced]);
  return opacity;
}

function Bone({ width, height, round = 6 }: { width: DimensionValue; height: number; round?: number }) {
  const theme = useTheme();
  return <View style={{ width, height, borderRadius: round, backgroundColor: theme.subtleStrong }} />;
}

/** Placeholder rows with the shape of a list row, while the first load runs. */
export function SkeletonList({ rows = 5, hero = false }: { rows?: number; hero?: boolean }) {
  const theme = useTheme();
  const opacity = usePulse();
  const card = { backgroundColor: theme.background, borderColor: theme.border };
  return (
    <Animated.View style={[styles.list, { opacity }]} accessibilityLabel="جارٍ التحميل" testID="loading">
      {hero ? (
        <View style={[styles.hero, card]}>
          <Bone width="35%" height={12} />
          <Bone width="55%" height={22} />
          <Bone width="40%" height={12} />
          <Bone width="100%" height={48} round={12} />
        </View>
      ) : null}
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={[styles.row, card]}>
          <Bone width={44} height={44} round={10} />
          <View style={styles.lines}>
            <Bone width="60%" height={12} />
            <Bone width="40%" height={10} />
          </View>
          <Bone width={36} height={12} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
  hero: {
    gap: 14,
    padding: 20,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  lines: {
    flex: 1,
    gap: 8,
  },
});
