import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { ApiStudentAccount } from '@/api/types';
import { Banner } from '@/components/ui/banner';
import { BottomSheet, SheetBody, SheetFooter, SheetHeader } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { InfoLine } from '@/components/ui/card';
import { Chip, Segmented } from '@/components/ui/chip';
import { Field, FieldShell } from '@/components/ui/input';
import { creditsLabel, money, monthsCount, sessionsCount, slashDate, studentName } from '@/lib/labels';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export type PaymentBody = { type: 'sub'; value: number } | { type: 'ins' };

type PaymentSheetProps = {
  visible: boolean;
  account: ApiStudentAccount;
  onClose: () => void;
  /** Records the payment and closes; rejects with an `ApiError` the form shows. */
  onPay: (body: PaymentBody) => Promise<void>;
};

const QUICK_MONTHS = [1, 2, 3];

/** `YYYY-MM-DD` this many months later, rolling over short months the way the server does. */
function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + months, day)).toISOString().slice(0, 10);
}

export function PaymentSheet({ visible, account, onClose, onPay }: PaymentSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <PaymentForm account={account} onClose={onClose} onPay={onPay} />
    </BottomSheet>
  );
}

function PaymentForm({ account: current, onClose, onPay }: Omit<PaymentSheetProps, 'visible'>) {
  const theme = useTheme();
  // As it was when the form opened: the new balance arrives while the sheet is still closing.
  const [account] = useState(current);
  const { monthly_fee: fee, sessions_per_month: perMonth, credits, insurance } = account;
  const exempt = credits.unlimited;

  const [type, setType] = useState<'sub' | 'ins'>(exempt ? 'ins' : 'sub');
  const [amount, setAmount] = useState(exempt ? '' : String(fee));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const value = Number(amount) || 0;
  // The server counts whole months only and applies the same formula.
  const months = fee > 0 ? Math.floor(value / fee) : 0;
  const sessions = months * perMonth;
  const payable = type === 'ins' ? insurance.renewal_open : value > 0;

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      await onPay(type === 'ins' ? { type } : { type, value });
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 0
          ? 'تسجيل الدفع يحتاج إلى اتصال بالإنترنت. لم تُسجّل أي دفعة.'
          : failure instanceof ApiError
            ? failure.message
            : 'تعذّر تسجيل الدفعة',
      );
      setSaving(false);
    }
  };

  return (
    <>
      <SheetHeader
        title="دفعة جديدة"
        subtitle={`${studentName(account.student)} · ${exempt ? 'معفى من الاشتراك' : `${money(fee)} في الشهر`}`}
        onClose={onClose}
      />
      <SheetBody>
        <Segmented
          options={[
            { value: 'sub', label: 'الاشتراك', disabled: exempt },
            { value: 'ins', label: 'التأمين' },
          ]}
          value={type}
          onChange={(next) => {
            setType(next);
            setError(null);
          }}
          testID="payment-type"
        />
        {error ? <Banner icon="circleAlert" tone="danger" title="لم تُسجّل الدفعة" text={error} testID="payment-error" /> : null}

        {type === 'sub' ? (
          <>
            <FieldShell label="اختيار سريع">
              <View style={styles.quick}>
                {QUICK_MONTHS.map((count) => (
                  <Chip
                    key={count}
                    label={monthsCount(count)}
                    selected={value === fee * count}
                    onPress={() => setAmount(String(fee * count))}
                    testID={`months-${count}`}
                  />
                ))}
              </View>
            </FieldShell>
            <Field
              label="المبلغ"
              value={amount}
              onChangeText={(text) => setAmount(text.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              inputMode="numeric"
              suffix="د.ج"
              helper={value > 0 && months === 0 ? 'أقل من اشتراك شهر: لا تُضاف حصص.' : 'يمكن تعديله. تُحسب الأشهر الكاملة فقط.'}
              testID="payment-amount"
            />
            <View style={[styles.summary, { backgroundColor: theme.subtle }]}>
              <InfoLine label="المدة" value={months === 0 ? '—' : monthsCount(months)} />
              <InfoLine label="الحصص المضافة" value={sessions === 0 ? '—' : sessionsCount(sessions)} />
              {months > 0 ? (
                <InfoLine
                  label="الفترة"
                  value={`${slashDate(account.next_start_at)} إلى ${slashDate(addMonths(account.next_start_at, months))}`}
                />
              ) : null}
              <InfoLine label="الرصيد بعد الدفعة" value={creditsLabel({ unlimited: false, remaining: (credits.remaining ?? 0) + sessions })} />
            </View>
          </>
        ) : (
          <>
            {insurance.renewal_open ? null : (
              <Banner
                icon="info"
                title={`مؤمّن حتى ${insurance.expires_at ? slashDate(insurance.expires_at) : ''}`}
                text="يمكن تجديد التأمين في الشهر الأخير فقط."
                testID="insurance-closed"
              />
            )}
            <Field label="المبلغ" value={String(insurance.value)} editable={false} suffix="د.ج" helper="مبلغ التأمين ثابت" />
            <View style={[styles.summary, { backgroundColor: theme.subtle }]}>
              <InfoLine label="التأمين الحالي" value={insurance.expires_at ? slashDate(insurance.expires_at) : 'لا يوجد'} />
              {insurance.renewal_open ? <InfoLine label="ساري حتى" value={slashDate(insurance.next_expiry)} /> : null}
            </View>
          </>
        )}
      </SheetBody>
      <SheetFooter>
        <Button
          label={
            saving
              ? 'جارٍ التسجيل...'
              : type === 'ins'
                ? `تأكيد دفع التأمين · ${money(insurance.value)}`
                : `تأكيد الدفع · ${money(value)}`
          }
          size="lg"
          loading={saving}
          disabled={!payable}
          onPress={submit}
          testID="payment-confirm"
        />
        <Button label="إلغاء" variant="ghost" disabled={saving} onPress={onClose} />
      </SheetFooter>
    </>
  );
}

const styles = StyleSheet.create({
  quick: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summary: {
    gap: 8,
    padding: 14,
    borderRadius: radius.lg,
  },
});
