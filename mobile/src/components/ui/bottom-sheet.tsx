import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIsTablet } from '@/hooks/use-layout';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { rtl, rtlProps } from '@/theme/rtl';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { IconButton } from './button';
import { Txt } from './txt';

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Largest share of the screen height the sheet may take. */
  maxHeightRatio?: number;
  /** Width of the dialog that replaces the sheet on a tablet. */
  dialogWidth?: number;
};

const OPEN = Easing.bezier(0.32, 0.72, 0, 1);

/** Slides up from the bottom on a phone; opens as a centred dialog on a tablet. */
export function BottomSheet({ visible, onClose, children, maxHeightRatio = 0.93, dialogWidth = 520 }: BottomSheetProps) {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tablet = useIsTablet();
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reduced ? 0 : visible ? (tablet ? 300 : 420) : 200,
      easing: visible ? OPEN : Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => animation.stop();
  }, [visible, progress, reduced, tablet]);

  if (!mounted) return null;

  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onClose}>
      <View {...rtlProps} style={[styles.fill, rtl]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay, opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="إغلاق" />
        </Animated.View>
        <KeyboardAvoidingView behavior="padding" style={[styles.avoider, tablet && styles.centered]}>
          <Animated.View
            style={[
              styles.sheet,
              { backgroundColor: theme.background },
              tablet
                ? {
                    maxWidth: dialogWidth,
                    maxHeight: (height - insets.top - insets.bottom) * 0.9,
                    borderRadius: radius.xxl,
                    opacity: progress,
                    transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
                  }
                : {
                    maxHeight: (height - insets.top) * maxHeightRatio,
                    paddingBottom: insets.bottom,
                    borderTopStartRadius: radius.xxxl,
                    borderTopEndRadius: radius.xxxl,
                    transform: [
                      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) },
                    ],
                  },
            ]}>
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

type SheetHeaderProps = { title: string; subtitle?: string; onClose?: () => void; children?: ReactNode };

export function SheetHeader({ title, subtitle, onClose, children }: SheetHeaderProps) {
  const theme = useTheme();
  const tablet = useIsTablet();
  return (
    <View style={[styles.header, { borderBottomColor: theme.border }]}>
      {tablet ? <View style={styles.headerGap} /> : <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />}
      <View style={styles.titleRow}>
        <View style={styles.fill}>
          <Txt variant="h3" accessibilityRole="header">
            {title}
          </Txt>
          {subtitle ? (
            <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
        {onClose ? <IconButton icon="x" label="إغلاق" variant="ghost" onPress={onClose} testID="sheet-close" /> : null}
      </View>
      {children}
    </View>
  );
}

export function SheetBody({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      style={styles.shrink}
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}

/** Holds the main action, always within reach of the thumb. */
export function SheetFooter({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.footer, { borderTopColor: theme.border }]}>{children}</View>;
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  avoider: {
    flex: 1,
    justifyContent: 'flex-end',
    pointerEvents: 'box-none',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheet: {
    width: '100%',
    alignSelf: 'center',
    overflow: 'hidden',
    boxShadow: '0 -8px 32px -4px rgba(0, 0, 0, 0.14)',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerGap: {
    height: 16,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    marginTop: 8,
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  body: {
    padding: 20,
    gap: 20,
  },
  footer: {
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
  },
});
