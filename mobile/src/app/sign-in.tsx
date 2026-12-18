import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, hostOf, MIN_API_VERSION, OUTDATED_SERVER_MESSAGE, publicApi, toBaseUrl } from '@/api/client';
import type { ServerInfo } from '@/api/types';
import { QrScanner } from '@/components/auth/qr-scanner';
import { AccountRow } from '@/components/sheets/account-sheet';
import { AtharLogo } from '@/components/ui/athar-logo';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Field } from '@/components/ui/input';
import { StarPattern } from '@/components/ui/star-pattern';
import { Steps } from '@/components/ui/steps';
import { CheckMark } from '@/components/ui/switch';
import { Txt } from '@/components/ui/txt';
import { useIsTablet } from '@/hooks/use-layout';
import { useAuth, type Account } from '@/store/auth-store';
import { rtl } from '@/theme/rtl';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Step = 'server' | 'qr' | 'login';

/** Sign-in flow: pick the club's server, then enter email and password. */
export default function SignInScreen() {
  const router = useRouter();
  const theme = useTheme();
  const tablet = useIsTablet();
  const insets = useSafeAreaInsets();
  const { accounts, account, signIn, switchAccount } = useAuth();

  const [step, setStep] = useState<Step>('server');
  const [link, setLink] = useState('');
  const [server, setServer] = useState<{ baseUrl: string; info: ServerInfo } | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canSignIn = email.trim().length > 0 && password.length > 0;
  /** Reached from "إضافة حساب" while still signed in. */
  const addingAccount = account !== null;
  const saved = accounts.filter((item) => item.id !== account?.id && (item.token || item.remembered));

  const go = (next: Step) => {
    setError(null);
    setNotice(null);
    setStep(next);
  };

  // Android back returns to the server step instead of leaving.
  useEffect(() => {
    if (step === 'server') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setError(null);
      setNotice(null);
      setStep('server');
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  const enterApp = () => (router.canDismiss() ? router.dismissTo('/') : router.replace('/'));

  /** Confirm the link points at an Athar server, then show the login form. */
  const connect = async (value: string, presetEmail = '') => {
    const baseUrl = toBaseUrl(value);
    Keyboard.dismiss();
    setError(null);
    setNotice(null);
    if (!baseUrl) {
      setError('رابط النادي غير صالح');
      return;
    }
    setBusy(true);
    try {
      const info = await publicApi.server(baseUrl);
      if (info.api_version < MIN_API_VERSION) {
        setError(OUTDATED_SERVER_MESSAGE);
        return;
      }
      setServer({ baseUrl, info });
      setEmail(presetEmail);
      setPassword('');
      setStep('login');
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 0 ? failure.message : 'هذا الرابط لا يشير إلى سيرفر أثر',
      );
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!canSignIn || busy || !server) return;
    Keyboard.dismiss();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await signIn({ baseUrl: server.baseUrl, server: server.info, email, password, remember });
      enterApp();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'تعذّر تسجيل الدخول');
      setBusy(false);
    }
  };

  const forgotPassword = async () => {
    if (!server) return;
    setError(null);
    if (!email.trim()) {
      setNotice('اكتب بريدك الإلكتروني أولًا ثم اضغط هنا لإرسال رابط الاستعادة');
      return;
    }
    try {
      const { message } = await publicApi.forgotPassword(server.baseUrl, email.trim());
      setNotice(message);
    } catch (failure) {
      setNotice(null);
      setError(failure instanceof ApiError ? failure.message : 'تعذّر إرسال رابط الاستعادة');
    }
  };

  const openSaved = (item: Account) => {
    if (item.token) {
      switchAccount(item.id);
      enterApp();
    } else {
      void connect(item.baseUrl, item.user.email);
    }
  };

  const message = error ? (
    <Txt variant="bodySm" color={theme.dangerFg} testID="auth-error">
      {error}
    </Txt>
  ) : notice ? (
    <Txt variant="bodySm" color={theme.fgSecondary} testID="auth-notice">
      {notice}
    </Txt>
  ) : null;

  const heading = (title: string, subtitle: string) => (
    <View>
      <AtharLogo height={44} color={theme.foreground} />
      <Txt variant="h2" style={styles.title} accessibilityRole="header">
        {title}
      </Txt>
      <Txt color={theme.fgMuted}>{subtitle}</Txt>
    </View>
  );

  const content =
    step === 'server' ? (
      <>
        {heading('اختر ناديك', 'ادخل بحساب محفوظ، أو أضف ناديًا جديدًا.')}
        {saved.length > 0 ? (
          <View style={styles.saved}>
            <Txt variant="bodySm" color={theme.fgMuted}>
              الحسابات المحفوظة
            </Txt>
            {saved.map((item) => (
              <AccountRow key={item.id} account={item} onPress={() => openSaved(item)} testID="saved-account" />
            ))}
            <View style={styles.divider}>
              <View style={[styles.rule, { backgroundColor: theme.border }]} />
              <Txt variant="bodyXs" color={theme.fgMuted}>
                أو أضف ناديًا جديدًا
              </Txt>
              <View style={[styles.rule, { backgroundColor: theme.border }]} />
            </View>
          </View>
        ) : null}
        <Field
          label="رابط النادي"
          icon="link"
          value={link}
          onChangeText={setLink}
          placeholder="مثال: myclub.athar.app"
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={() => connect(link)}
          testID="server-input"
        />
        {message}
        <Button label="مسح رمز QR بدلًا من ذلك" icon="qr" variant="outline" size="lg" onPress={() => go('qr')} testID="use-qr" />
      </>
    ) : step === 'qr' ? (
      <>
        {heading('امسح رمز QR', 'وجّه الكاميرا نحو الرمز الذي أعطاك إياه مشرف النادي.')}
        {message}
        <QrScanner onScanned={(value) => void connect(value)} onUseLink={() => go('server')} />
      </>
    ) : (
      <>
        {heading('تسجيل الدخول', server ? `${server.info.name} · ${hostOf(server.baseUrl)}` : '')}
        <Field
          label="البريد الإلكتروني"
          icon="mail"
          value={email}
          onChangeText={setEmail}
          editable={!busy}
          placeholder="name@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          testID="email-input"
        />
        <Field
          label="كلمة السر"
          icon="lock"
          value={password}
          onChangeText={setPassword}
          editable={!busy}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={submit}
          testID="password-input"
          accessory={
            <Pressable
              onPress={() => setShowPassword((value) => !value)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}>
              <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} color={theme.fgMuted} />
            </Pressable>
          }
        />
        {message}
        <View style={styles.options}>
          <Pressable
            onPress={() => setRemember((value) => !value)}
            hitSlop={12}
            style={styles.remember}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: remember }}
            accessibilityLabel="حفظ المعلومات"
            testID="remember">
            <CheckMark on={remember}>
              <Icon name="check" size={14} color={theme.inverseForeground} strokeWidth={3} />
            </CheckMark>
            <Txt color={theme.fgSecondary}>حفظ المعلومات</Txt>
          </Pressable>
          <Pressable onPress={forgotPassword} hitSlop={12} accessibilityRole="button" testID="forgot-password">
            <Txt weight={500}>نسيت كلمة السر؟</Txt>
          </Pressable>
        </View>
      </>
    );

  const action =
    step === 'server' ? (
      <Button
        label={busy ? 'جارٍ الاتصال...' : 'متابعة'}
        size="lg"
        loading={busy}
        disabled={!link.trim()}
        onPress={() => connect(link)}
        testID="server-continue"
      />
    ) : step === 'login' ? (
      <Button
        label={busy ? 'جارٍ الدخول...' : 'الدخول'}
        size="lg"
        loading={busy}
        disabled={!canSignIn}
        onPress={submit}
        testID="login-submit"
      />
    ) : null;

  const steps = (
    <Steps steps={['النادي', 'الدخول']} current={step === 'login' ? 1 : 0} onSelect={() => go('server')} />
  );
  const back = addingAccount ? (
    <Button label="الرجوع" icon="arrowRight" variant="ghost" onPress={() => router.back()} style={styles.back} testID="back" />
  ) : null;

  if (tablet) {
    return (
      <View style={[styles.screen, rtl, { backgroundColor: theme.background }]}>
        <StarPattern />
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, { backgroundColor: theme.background, borderColor: theme.border }]}>
            {back}
            {steps}
            {content}
            {action}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.screen, rtl, { backgroundColor: theme.canvas }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {back}
          {steps}
          {content}
        </ScrollView>
        {action ? <View style={[styles.action, { paddingBottom: Math.max(insets.bottom, 16) }]}>{action}</View> : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    gap: 20,
    padding: 16,
  },
  action: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    gap: 20,
    padding: 28,
    borderRadius: radius.xxl,
    borderWidth: 1,
  },
  back: {
    alignSelf: 'flex-start',
  },
  title: {
    marginTop: 12,
  },
  saved: {
    gap: 12,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  rule: {
    flex: 1,
    height: 1,
  },
  options: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  remember: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
