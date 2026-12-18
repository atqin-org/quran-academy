import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { ApiBalances, ApiStudent, BalanceFilter } from '@/api/types';
import { PagedList } from '@/components/paged-list';
import { AccountPanel } from '@/components/payments/account-panel';
import { Screen, TabHeader } from '@/components/screen';
import { CountTiles } from '@/components/stat-tiles';
import { StudentRow } from '@/components/students/student-row';
import { Chip, ChipRow } from '@/components/ui/chip';
import { SearchField } from '@/components/ui/input';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError, StateView } from '@/components/ui/state-view';
import { Txt } from '@/components/ui/txt';
import { useDebounced } from '@/hooks/use-debounced';
import { useIsTablet } from '@/hooks/use-layout';
import { usePages } from '@/hooks/use-pages';
import { clubLabel } from '@/lib/account';
import { studentName } from '@/lib/labels';
import { useAuth } from '@/store/auth-store';
import { cacheKey } from '@/sync/store';
import { useTheme } from '@/theme/use-theme';

const FILTERS: { value: BalanceFilter; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'out', label: 'نفد أو مستحق' },
  { value: 'low', label: 'قارب النفاد' },
  { value: 'ok', label: 'الرصيد كافٍ' },
];

/** Who needs following up, lowest balance first. */
export default function PaymentsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const tablet = useIsTablet();
  const { account, api } = useAuth();
  const [filter, setFilter] = useState<BalanceFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const search = useDebounced(query.trim());

  const pages = usePages<ApiStudent, ApiBalances>(
    account && api ? cacheKey.balances(account.id, `${filter}|${search}`) : null,
    (page) => api!.balances({ balance: filter, search, page, per_page: 30 }),
  );

  const { reload } = pages.first;
  const seenFocus = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seenFocus.current) reload();
      seenFocus.current = true;
    }, [reload]),
  );

  if (!account) return null;

  const counts = pages.first.data?.meta.counts;
  const selected = tablet ? (pages.data.find((item) => item.id === selectedId) ?? pages.data[0]) : undefined;

  const list = (
    <PagedList
      pages={pages}
      renderItem={(student) => (
        <StudentRow
          student={student}
          show="balance"
          selected={student.id === selected?.id}
          onPress={() =>
            tablet ? setSelectedId(student.id) : router.push({ pathname: '/balance/[id]', params: { id: student.id } })
          }
        />
      )}
      header={
        <>
          <CountTiles
            items={[
              { label: 'نفد أو مستحق', value: counts?.out ?? '—', color: theme.dangerFg },
              { label: 'قارب النفاد', value: counts?.low ?? '—', color: theme.warningFg },
              { label: 'دفعات اليوم', value: counts?.payments_today ?? '—' },
            ]}
          />
          <SearchField value={query} onChangeText={setQuery} placeholder="ابحث عن طالب" testID="payments-search" />
          <ChipRow>
            {FILTERS.map((item) => (
              <Chip
                key={item.value}
                label={item.label}
                selected={filter === item.value}
                onPress={() => setFilter(item.value)}
                testID={`balance-${item.value}`}
              />
            ))}
          </ChipRow>
        </>
      }
      placeholder={
        pages.first.loading ? (
          <SkeletonList rows={6} />
        ) : pages.first.error ? (
          <LoadError title="تعذّر تحميل الأرصدة" message={pages.first.error} onRetry={pages.first.reload} />
        ) : (
          <StateView
            icon="wallet"
            title="لا يوجد طلاب هنا"
            text={search ? 'تحقّق من الاسم، أو غيّر المرشّح.' : 'لا أحد في هذه القائمة الآن.'}
            action={filter !== 'all' || search ? 'عرض الكل' : undefined}
            onAction={() => {
              setFilter('all');
              setQuery('');
            }}
          />
        )
      }
    />
  );

  return (
    <Screen scroll={false} header={<TabHeader title="المدفوعات" subtitle={clubLabel(account)} />}>
      {tablet ? (
        <View style={styles.panes}>
          <View style={styles.list}>{list}</View>
          <ScrollView style={styles.fill} contentContainerStyle={styles.panel} keyboardShouldPersistTaps="handled">
            {selected ? (
              <>
                <Txt variant="h3">{studentName(selected)}</Txt>
                <AccountPanel key={selected.id} studentId={selected.id} onPaid={reload} />
              </>
            ) : null}
          </ScrollView>
        </View>
      ) : (
        list
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  panes: {
    flex: 1,
    flexDirection: 'row',
  },
  list: {
    width: '46%',
  },
  panel: {
    gap: 16,
    padding: 16,
    paddingTop: 8,
  },
});
