import { AmiriQuran_400Regular } from '@expo-google-fonts/amiri-quran/400Regular';
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
import { NotoNaskhArabic_500Medium } from '@expo-google-fonts/noto-naskh-arabic/500Medium';
import { NotoNaskhArabic_700Bold } from '@expo-google-fonts/noto-naskh-arabic/700Bold';
import { useFonts } from 'expo-font';
import { LocaleProvider, Stack, usePathname, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { LogBox, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PushManager } from '@/components/push-manager';
import { Sidebar } from '@/components/sidebar';
import { StateView } from '@/components/ui/state-view';
import { ToastProvider } from '@/components/ui/toast';
import { useIsTablet } from '@/hooks/use-layout';
import { AuthProvider, useAuth } from '@/store/auth-store';
import { SyncManager } from '@/sync/sync-manager';
import { rtl, rtlProps } from '@/theme/rtl';
import { ThemePreferenceProvider } from '@/theme/theme-preference';
import { useIsDark, useTheme } from '@/theme/use-theme';

SplashScreen.preventAutoHideAsync();

// Development only: without a network the phone also loses the dev server, and that
// warning's toast would cover the tab bar while the offline mode is being tried out.
if (__DEV__) LogBox.ignoreLogs([/Cannot connect to (Expo CLI|Metro)/]);

export default function RootLayout() {
  const [loaded, error] = useFonts({
    AmiriQuran_400Regular,
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
    NotoNaskhArabic_500Medium,
    NotoNaskhArabic_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <ThemePreferenceProvider>
        <AuthProvider>
          <Frame />
        </AuthProvider>
      </ThemePreferenceProvider>
    </SafeAreaProvider>
  );
}

/**
 * Shown instead of closing the app when a screen fails to draw, for example when
 * the club's server sends data this version of the app does not expect.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const theme = useTheme();
  return (
    <View {...rtlProps} style={[styles.root, styles.failed, rtl, { backgroundColor: theme.canvas }]}>
      <StateView
        icon="circleAlert"
        title="تعذّر عرض هذه الشاشة"
        text={`حدث خطأ غير متوقع. إن تكرر، فقد يكون سيرفر ناديك بإصدار أقدم من التطبيق.\n${error.message}`}
        action="إعادة المحاولة"
        onAction={() => void retry()}
        testID="screen-error"
      />
    </View>
  );
}

/** Screens with the side bar next to them on a tablet. */
function Frame() {
  const theme = useTheme();
  const dark = useIsDark();
  const tablet = useIsTablet();
  const pathname = usePathname();
  const { account } = useAuth();
  const sidebar = tablet && account !== null && pathname !== '/sign-in';

  return (
    // The app is Arabic-only: lay everything out right-to-left on every platform.
    <View {...rtlProps} style={[styles.root, rtl, { backgroundColor: theme.canvas }]}>
      <ToastProvider>
        <SyncManager>
          <LocaleProvider direction="rtl">
            <PushManager />
            <View style={styles.row}>
              {sidebar ? <Sidebar account={account} /> : null}
              <View style={styles.fill}>
                <Stack
                  screenOptions={{ headerShown: false, contentStyle: [rtl, { backgroundColor: theme.canvas }] }}
                />
              </View>
            </View>
          </LocaleProvider>
        </SyncManager>
      </ToastProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  failed: {
    justifyContent: 'center',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
  },
  fill: {
    flex: 1,
  },
});
