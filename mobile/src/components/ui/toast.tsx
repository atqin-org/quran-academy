import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { motion, radius } from '@/theme/tokens';
import { useIsDark, useTheme } from '@/theme/use-theme';

import { Icon } from './icon';
import { Txt } from './txt';

type ToastInput = {
  text: string;
  tone?: 'success' | 'danger';
  /** Adds a "تراجع" button. */
  onUndo?: () => void;
};

/** How long a message stays, in ms. */
const DURATION = 4000;
/** Keeps the message above the bottom navigation and screen footers. */
const BOTTOM_OFFSET = 92;

const ToastContext = createContext<(toast: ToastInput) => void>(() => {});

/** Shows a short message at the bottom of the screen. */
export function useToast(): (toast: ToastInput) => void {
  return use(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [toast, setToast] = useState<(ToastInput & { id: number }) | null>(null);
  const [shown] = useState(() => new Animated.Value(0));
  const counter = useRef(0);

  const show = useCallback((input: ToastInput) => {
    counter.current += 1;
    setToast({ ...input, id: counter.current });
  }, []);

  const id = toast?.id;
  useEffect(() => {
    if (id === undefined) return;
    const native = Platform.OS !== 'web';
    const enter = Animated.timing(shown, { toValue: 1, duration: reduced ? 0 : motion.base, useNativeDriver: native });
    enter.start();
    const timer = setTimeout(() => {
      Animated.timing(shown, { toValue: 0, duration: reduced ? 0 : motion.fast, useNativeDriver: native }).start(() =>
        setToast((current) => (current?.id === id ? null : current)),
      );
    }, DURATION);
    return () => {
      enter.stop();
      clearTimeout(timer);
    };
  }, [id, shown, reduced]);

  return (
    <ToastContext value={show}>
      {children}
      {toast ? (
        <View style={[styles.layer, { bottom: insets.bottom + BOTTOM_OFFSET }]}>
          <Animated.View
            style={[
              styles.mover,
              {
                opacity: shown,
                transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
              },
            ]}>
            <ToastCard toast={toast} onDone={() => setToast(null)} />
          </Animated.View>
        </View>
      ) : null}
    </ToastContext>
  );
}

function ToastCard({ toast, onDone }: { toast: ToastInput; onDone: () => void }) {
  const theme = useTheme();
  const dark = useIsDark();
  const success = (toast.tone ?? 'success') === 'success';
  const text = dark ? theme.foreground : theme.inverseForeground;
  return (
    <View
      style={[
        styles.toast,
        {
          backgroundColor: dark ? theme.popover : theme.inverse,
          borderColor: dark ? theme.borderStrong : theme.inverse,
        },
      ]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      testID="toast">
      <View style={[styles.mark, { backgroundColor: success ? theme.success : theme.danger }]}>
        <Icon name={success ? 'check' : 'x'} size={14} color="#ffffff" strokeWidth={2.5} />
      </View>
      <Txt color={text} style={styles.fill} numberOfLines={2}>
        {toast.text}
      </Txt>
      {toast.onUndo ? (
        <Pressable
          onPress={() => {
            toast.onUndo?.();
            onDone();
          }}
          hitSlop={14}
          accessibilityRole="button"
          testID="toast-undo">
          <Txt weight={500} color={text}>
            تراجع
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    start: 16,
    end: 16,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  mover: {
    width: '100%',
    maxWidth: 420,
  },
  toast: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.xl,
    borderWidth: 1,
    boxShadow: '0 12px 32px -4px rgba(0, 0, 0, 0.24)',
  },
  mark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: {
    flex: 1,
  },
});
