import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { UserRole } from '@/api/types';
import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/txt';
import { tabsFor } from '@/lib/roles';
import { rtl } from '@/theme/rtl';
import { useTheme } from '@/theme/use-theme';

type BottomNavProps = {
  role: UserRole;
  /** Route name of the focused tab. */
  active: string;
  onSelect: (name: string) => void;
};

export function BottomNav({ role, active, onSelect }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  return (
    <View
      style={[
        styles.bar,
        rtl,
        { backgroundColor: theme.background, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 10) },
      ]}>
      {tabsFor(role).map((tab) => {
        const focused = tab.name === active;
        const tint = focused ? theme.foreground : theme.fgMuted;
        return (
          <Pressable
            key={tab.name}
            onPress={() => onSelect(tab.name)}
            style={styles.item}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
            testID={`tab-${tab.name}`}>
            <View style={[styles.pill, focused && { backgroundColor: theme.subtle }]}>
              <Icon name={tab.icon} size={20} color={tint} />
            </View>
            <Txt size={12} lh={18} weight={focused ? 600 : 400} color={tint} align="center" numberOfLines={1}>
              {tab.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 10,
    paddingHorizontal: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  pill: {
    width: 52,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
});
