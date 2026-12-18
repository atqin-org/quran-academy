import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import { DetailHeader, Screen } from '@/components/screen';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Field } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { Txt } from '@/components/ui/txt';
import { useAuth } from '@/store/auth-store';
import { useTheme } from '@/theme/use-theme';

type Name = 'current_password' | 'password' | 'password_confirmation';

const FIELDS: { name: Name; label: string }[] = [
  { name: 'current_password', label: 'كلمة السر الحالية' },
  { name: 'password', label: 'كلمة السر الجديدة' },
  { name: 'password_confirmation', label: 'تأكيد كلمة السر الجديدة' },
];

/** Changes the password. Also where a new account lands until it has set its own. */
export default function ChangePasswordScreen() {
  const router = useRouter();
  const theme = useTheme();
  const toast = useToast();
  const { ready, account, api, updateUser, signOut } = useAuth();
  const [values, setValues] = useState<Record<Name, string>>({
    current_password: '',
    password: '',
    password_confirmation: '',
  });
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [failure, setFailure] = useState<string | null>(null);

  if (!ready) return null;
  if (!account || !api) return <Redirect href="/sign-in" />;

  const forced = account.user.must_change_password;
  const complete = FIELDS.every(({ name }) => values[name].length > 0);

  const submit = async () => {
    setSaving(true);
    setErrors({});
    setFailure(null);
    try {
      updateUser(await api.changePassword(values));
      toast({ text: 'تم تغيير كلمة السر.' });
      if (forced || !router.canGoBack()) router.replace('/');
      else router.back();
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.errors).length > 0) setErrors(error.errors);
      else setFailure(error instanceof ApiError ? error.message : 'تعذّر تغيير كلمة السر');
      setSaving(false);
    }
  };

  return (
    <Screen
      header={
        <DetailHeader title="تغيير كلمة السر" subtitle="الحساب" onBack={forced ? () => void signOut() : undefined} />
      }
      footer={
        <Button
          label={saving ? 'جارٍ الحفظ...' : 'حفظ كلمة السر'}
          size="lg"
          loading={saving}
          disabled={!complete}
          onPress={submit}
          style={styles.fill}
          testID="save-password"
        />
      }>
      <View style={styles.form}>
        {forced ? (
          <Banner icon="lock" title="اختر كلمة سر خاصة بك" text="لا يمكن متابعة الاستعمال بكلمة السر المؤقتة." />
        ) : null}
        {failure ? <Banner icon="circleAlert" tone="danger" title="لم تتغيّر كلمة السر" text={failure} /> : null}
        <Txt color={theme.fgMuted}>8 خانات على الأقل، فيها حرف كبير وحرف صغير ورقم ورمز.</Txt>
        {FIELDS.map(({ name, label }) => (
          <Field
            key={name}
            label={label}
            value={values[name]}
            onChangeText={(value) => setValues((current) => ({ ...current, [name]: value }))}
            error={errors[name]?.[0]}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            testID={name}
            accessory={
              <Pressable
                onPress={() => setVisible((value) => !value)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={visible ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}>
                <Icon name={visible ? 'eyeOff' : 'eye'} size={20} color={theme.fgMuted} />
              </Pressable>
            }
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  form: {
    width: '100%',
    maxWidth: 560,
    gap: 20,
  },
});
