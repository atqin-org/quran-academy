import { Redirect, useLocalSearchParams } from 'expo-router';

import type { ApiStudentAccount } from '@/api/types';
import { AccountPanel } from '@/components/payments/account-panel';
import { DetailHeader, Screen } from '@/components/screen';
import { studentName } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { useSyncState } from '@/sync/hooks';
import { cacheKey } from '@/sync/store';

export default function BalanceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const studentId = Number(id);
  const { ready, account } = useAuth();
  const { cache } = useSyncState();

  if (!ready) return null;
  if (!account) return <Redirect href="/sign-in" />;

  const data = cache[cacheKey.account(account.id, studentId)]?.data as ApiStudentAccount | undefined;
  return (
    <Screen header={<DetailHeader title="رصيد الحصص" subtitle={data ? studentName(data.student) : `رقم ${studentId}`} />}>
      <AccountPanel studentId={studentId} />
    </Screen>
  );
}
