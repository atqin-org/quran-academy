import { StyleSheet, View } from 'react-native';

import type { ApiCredits, ApiPayment } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { Card, InfoLine } from '@/components/ui/card';
import { Txt } from '@/components/ui/txt';
import { creditsTone, money, sessionsCount, slashDate } from '@/lib/labels';
import { toneColor } from '@/theme/tone';
import { useTheme } from '@/theme/use-theme';

type BalanceCardProps = {
  credits: ApiCredits;
  monthlyFee: number;
  paidUntil: string | null;
  lastPayment: ApiPayment | null;
};

/** Remaining sessions and the monthly subscription behind them. */
export function BalanceCard({ credits, monthlyFee, paidUntil, lastPayment }: BalanceCardProps) {
  const theme = useTheme();
  const tone = creditsTone(credits);
  const remaining = credits.remaining ?? 0;
  const state =
    tone === 'info' ? 'معفى' : remaining < 0 ? 'مستحق' : remaining === 0 ? 'نفد الرصيد' : tone === 'warning' ? 'قارب النفاد' : null;
  return (
    <Card style={styles.card} testID="balance-card">
      <View style={styles.top}>
        <Txt variant="h5">رصيد الحصص</Txt>
        {state ? <Badge dot tone={tone} label={state} /> : null}
      </View>
      {credits.unlimited ? (
        <Txt weight={600}>يحضر دون خصم من الرصيد</Txt>
      ) : (
        <View style={styles.figure}>
          <Txt variant="numXl" color={tone === 'neutral' ? theme.foreground : toneColor(theme, tone).text} testID="credits-remaining">
            {remaining < 0 ? `⁦−${-remaining}⁩` : remaining}
          </Txt>
          <Txt weight={600}>
            {remaining < 0 ? `${sessionsCount(-remaining)} غير مدفوعة` : remaining === 1 ? 'حصة متبقية' : remaining === 2 ? 'حصتان متبقيتان' : 'حصة متبقية'}
          </Txt>
        </View>
      )}
      <View style={styles.lines}>
        <InfoLine label="الاشتراك الشهري" value={monthlyFee > 0 ? money(monthlyFee) : 'معفى'} />
        {paidUntil ? <InfoLine label="مدفوع حتى" value={slashDate(paidUntil)} /> : null}
        <InfoLine
          label="آخر دفعة"
          value={
            lastPayment
              ? `${money(lastPayment.value)}${lastPayment.created_at ? ` · ${slashDate(lastPayment.created_at.slice(0, 10))}` : ''}`
              : 'لا توجد'
          }
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  figure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  lines: {
    gap: 6,
  },
});
