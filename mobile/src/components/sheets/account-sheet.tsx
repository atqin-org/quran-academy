import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { hostOf } from '@/api/client';
import { UserAvatar } from '@/components/ui/user-avatar';
import { BottomSheet, SheetBody, SheetFooter, SheetHeader } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/txt';
import { ROLE_LABEL } from '@/lib/labels';
import { fullName, useAuth, type Account } from '@/store/auth-store';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** "إدارة الحسابات": switch between signed-in accounts or add another. */
export function AccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const { accounts, account, switchAccount } = useAuth();
  const signedIn = accounts.filter((item) => item.token);

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeightRatio={0.8}>
      <SheetHeader title="إدارة الحسابات" subtitle="بدّل بين النوادي والأدوار دون إعادة الدخول" onClose={onClose} />
      <SheetBody>
        <View style={styles.list}>
          {signedIn.map((item) => (
            <AccountRow
              key={item.id}
              account={item}
              active={item.id === account?.id}
              onPress={() => {
                onClose();
                if (item.id === account?.id) return;
                switchAccount(item.id);
                router.replace('/');
              }}
            />
          ))}
        </View>
      </SheetBody>
      <SheetFooter>
        <Button
          label="إضافة حساب نادٍ آخر"
          icon="plus"
          size="lg"
          onPress={() => {
            onClose();
            router.push('/sign-in');
          }}
          testID="add-account"
        />
      </SheetFooter>
    </BottomSheet>
  );
}

type AccountRowProps = { account: Account; active?: boolean; onPress: () => void; testID?: string };

export function AccountRow({ account, active = false, onPress, testID }: AccountRowProps) {
  const theme = useTheme();
  const name = fullName(account.user);
  const host = hostOf(account.baseUrl);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: active || pressed ? theme.subtle : theme.background,
          borderColor: active ? theme.borderStrong : theme.border,
        },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${name}، ${host}`}
      testID={testID}>
      <UserAvatar user={account.user} tone={active ? 'neutral' : 'ink'} />
      <View style={styles.fill}>
        <Txt weight={600} numberOfLines={1}>
          {name}
        </Txt>
        <Txt variant="bodyXs" color={theme.fgMuted} numberOfLines={1}>
          {`${ROLE_LABEL[account.user.role]} · ${host}`}
        </Txt>
      </View>
      <Icon name={active ? 'check' : 'chevronLeft'} size={18} color={active ? theme.foreground : theme.fgSubtle} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
  fill: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
});
