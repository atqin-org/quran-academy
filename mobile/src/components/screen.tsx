import { useRouter } from 'expo-router';
import type { ReactNode, RefObject } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountChip, NotificationBell } from '@/components/header-actions';
import { SyncBanner } from '@/components/sync-banner';
import { IconButton } from '@/components/ui/button';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { rtl } from '@/theme/rtl';
import { useTheme } from '@/theme/use-theme';

type ScreenProps = {
  header: ReactNode;
  children: ReactNode;
  /** Pinned under the content, e.g. form buttons. */
  footer?: ReactNode;
  /** Off when the content scrolls on its own, like a long list or two panes. */
  scroll?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** To move the content from outside, e.g. on to the next student. */
  scrollRef?: RefObject<ScrollView | null>;
  /** Told how far down the content is, as it scrolls. */
  onScrollOffset?: (offset: number) => void;
};

/** Space between the blocks of a scrolling screen. */
export const SCREEN_GAP = 16;

/** Frame of every signed-in screen: header, sync notices, scrolling content and an optional footer. */
export function Screen({
  header,
  children,
  footer,
  scroll = true,
  onRefresh,
  refreshing = false,
  scrollRef,
  onScrollOffset,
}: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.fill, rtl, { backgroundColor: theme.canvas }]}>
      {header}
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'ios'} style={styles.fill}>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            onScroll={onScrollOffset ? (event) => onScrollOffset(event.nativeEvent.contentOffset.y) : undefined}
            scrollEventThrottle={16}
            style={styles.fill}
            contentContainerStyle={[styles.content, { paddingBottom: footer ? 24 : insets.bottom + 32 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}>
            <SyncBanner />
            {children}
          </ScrollView>
        ) : (
          children
        )}
        {footer ? <ScreenFooter>{footer}</ScreenFooter> : null}
      </KeyboardAvoidingView>
    </View>
  );
}

export function ScreenFooter({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.footer,
        { backgroundColor: theme.background, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, 12) },
      ]}>
      {children}
    </View>
  );
}

type TabHeaderProps = {
  title: string;
  subtitle?: string;
  /** A shortcut that belongs to this tab, drawn before the account. */
  action?: ReactNode;
};

/** Header of a tab: title at the start, account and notifications at the end. */
export function TabHeader({ title, subtitle, action }: TabHeaderProps) {
  const insets = useSafeAreaInsets();
  const tablet = useIsTablet();
  const theme = useTheme();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
      <View style={styles.fill}>
        <Txt variant="h2" accessibilityRole="header">
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {action}
      {tablet ? null : <AccountChip />}
      <NotificationBell />
    </View>
  );
}

type DetailHeaderProps = {
  title: string;
  subtitle?: string;
  /** Drawn at the trailing edge. */
  trailing?: ReactNode;
  /** Replaces going back, e.g. to ask about unsaved changes. */
  onBack?: () => void;
  bordered?: boolean;
};

/** Header of a pushed screen. The back arrow is on the right and points right. */
export function DetailHeader({ title, subtitle, trailing, onBack, bordered = false }: DetailHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <View
      style={[
        styles.header,
        { paddingTop: insets.top + 12 },
        bordered && { borderBottomWidth: 1, borderBottomColor: theme.border },
      ]}>
      <IconButton icon="arrowRight" label="الرجوع" onPress={back} testID="back" />
      <View style={styles.fill}>
        <Txt variant="h2" lh={32} size={22} numberOfLines={1} accessibilityRole="header">
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {trailing ? <View>{trailing}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingTop: 8,
    gap: SCREEN_GAP,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  footer: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
});
