import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ApiPayment, ApiStudentAccount } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Group, SectionTitle } from '@/components/ui/card';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError } from '@/components/ui/state-view';
import { useToast } from '@/components/ui/toast';
import { Txt } from '@/components/ui/txt';
import { money, slashDate } from '@/lib/labels';
import { useSession } from '@/store/auth-store';
import { useCached } from '@/sync/hooks';
import { cacheKey, syncStore } from '@/sync/store';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { BalanceCard } from './balance-card';
import { PaymentSheet, type PaymentBody } from './payment-sheet';

type Filter = 'all' | ApiPayment['type'];

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'sub', label: 'الاشتراك' },
  { value: 'ins', label: 'التأمين' },
];

type AccountPanelProps = {
  studentId: number;
  /** Called after a payment, so lists showing the balance can refresh. */
  onPaid?: () => void;
};

/** One student's balance, insurance and payments, with the way to record a new one. */
export function AccountPanel({ studentId, onPaid }: AccountPanelProps) {
  const router = useRouter();
  const theme = useTheme();
  const toast = useToast();
  const { account: user, api } = useSession();
  const key = cacheKey.account(user.id, studentId);
  const { data, loading, error, reload } = useCached<ApiStudentAccount>(key, () => api.studentAccount(studentId));
  const [paying, setPaying] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');

  if (!data) {
    return loading ? (
      <SkeletonList hero rows={3} />
    ) : (
      <LoadError title="تعذّر تحميل الرصيد" message={error} onRetry={reload} />
    );
  }

  const pay = async (body: PaymentBody) => {
    syncStore.putCache(key, await api.recordPayment(studentId, body));
    setPaying(false);
    toast({ text: `تم الدفع · ${money(body.type === 'ins' ? data.insurance.value : body.value)}` });
    onPaid?.();
  };

  const { insurance } = data;
  const today = new Date().toISOString().slice(0, 10);
  const insured = insurance.expires_at !== null && insurance.expires_at >= today;
  const payments = data.payments.filter((item) => filter === 'all' || item.type === filter);

  return (
    <View style={styles.panel}>
      <BalanceCard
        credits={data.credits}
        monthlyFee={data.monthly_fee}
        paidUntil={data.paid_until}
        lastPayment={data.payments[0] ?? null}
      />
      <View style={[styles.insurance, { backgroundColor: theme.background, borderColor: theme.border }]}>
        <Icon name="shieldCheck" size={20} color={theme.fgSecondary} />
        <View style={styles.fill}>
          <Txt weight={500}>التأمين السنوي</Txt>
          <Txt variant="bodyXs" color={theme.fgMuted}>
            {insurance.expires_at
              ? `${insured ? 'صالح حتى' : 'منتهٍ منذ'} ${slashDate(insurance.expires_at)} · ${money(insurance.value)}`
              : `لم يُدفع · ${money(insurance.value)}`}
          </Txt>
        </View>
        <Badge dot tone={insured ? 'success' : 'danger'} label={insured ? 'ساري' : insurance.expires_at ? 'منتهٍ' : 'غير مدفوع'} />
      </View>

      <View style={styles.actions}>
        <Button label="دفعة جديدة" icon="plus" size="lg" onPress={() => setPaying(true)} style={styles.fill} testID="pay" />
        <Button
          label="ملف الطالب"
          icon="user"
          variant="outline"
          size="lg"
          onPress={() => router.push({ pathname: '/student/[id]', params: { id: studentId } })}
          style={styles.fill}
          testID="open-student"
        />
      </View>

      <SectionTitle title="سجلّ المدفوعات" />
      <ChipRow>
        {FILTERS.map((item) => (
          <Chip key={item.value} label={item.label} selected={filter === item.value} onPress={() => setFilter(item.value)} />
        ))}
      </ChipRow>
      {payments.length > 0 ? (
        <Group>
          {payments.map((item) => (
            <PaymentRow key={item.id} payment={item} />
          ))}
        </Group>
      ) : (
        <Txt color={theme.fgMuted}>لا توجد دفعات.</Txt>
      )}

      <PaymentSheet visible={paying} account={data} onClose={() => setPaying(false)} onPay={pay} />
    </View>
  );
}

function PaymentRow({ payment }: { payment: ApiPayment }) {
  const theme = useTheme();
  const insurance = payment.type === 'ins';
  return (
    <View style={styles.payment} testID={`payment-${payment.id}`}>
      <View style={[styles.icon, { backgroundColor: theme.subtle }]}>
        <Icon name={insurance ? 'shieldCheck' : 'receipt'} size={20} color={theme.fgSecondary} />
      </View>
      <View style={styles.fill}>
        <Txt weight={500}>{insurance ? 'تأمين سنوي' : 'اشتراك'}</Txt>
        <Txt variant="bodyXs" color={theme.fgMuted}>
          {[payment.created_at && slashDate(payment.created_at.slice(0, 10)), payment.recorded_by].filter(Boolean).join(' · ')}
        </Txt>
        {payment.start_at && payment.end_at ? (
          <Txt variant="bodyXs" color={theme.fgMuted}>
            {`${slashDate(payment.start_at)} إلى ${slashDate(payment.end_at)}`}
          </Txt>
        ) : null}
      </View>
      <Txt variant="h5">{money(payment.value)}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  panel: {
    gap: 16,
  },
  insurance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  payment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  icon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
});
