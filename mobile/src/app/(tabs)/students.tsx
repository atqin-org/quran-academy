import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { StudentSort } from '@/api/client';
import type { ApiStudent, Paginated } from '@/api/types';
import { PagedList } from '@/components/paged-list';
import { Screen, TabHeader } from '@/components/screen';
import { StudentRow } from '@/components/students/student-row';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { SearchField } from '@/components/ui/input';
import { SkeletonList } from '@/components/ui/skeleton';
import { LoadError, StateView } from '@/components/ui/state-view';
import { useDebounced } from '@/hooks/use-debounced';
import { useIsTablet } from '@/hooks/use-layout';
import { usePages } from '@/hooks/use-pages';
import { clubLabel } from '@/lib/account';
import { studentsCount } from '@/lib/labels';
import { managesStudents } from '@/lib/roles';
import { useAuth } from '@/store/auth-store';
import { cacheKey } from '@/sync/store';

const SORTS: { value: StudentSort; label: string }[] = [
  { value: 'name', label: 'الاسم' },
  { value: 'memorization', label: 'الحفظ' },
  { value: 'attendance', label: 'الحضور' },
];

export default function StudentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tablet = useIsTablet();
  const { account, api } = useAuth();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<StudentSort>('name');
  const search = useDebounced(query.trim());

  const pages = usePages<ApiStudent, Paginated<ApiStudent>>(
    account && api ? cacheKey.students(account.id, `${sort}|${search}`) : null,
    (page) => api!.students({ search, sort, page, per_page: 30 }),
  );
  if (!account) return null;

  const manages = managesStudents(account.user.role);
  const total = pages.first.data?.meta.total;

  return (
    <View style={styles.fill}>
      <Screen
        scroll={false}
        header={
          <TabHeader
            title="الطلاب"
            subtitle={[clubLabel(account), total !== undefined && studentsCount(total)].filter(Boolean).join(' · ')}
          />
        }>
        <PagedList
          pages={pages}
          columns={tablet ? 2 : 1}
          bottomSpace={manages ? 88 : 32}
          renderItem={(student) => (
            <StudentRow
              student={student}
              show={manages ? 'balance' : 'memorization'}
              onPress={() => router.push({ pathname: '/student/[id]', params: { id: student.id } })}
            />
          )}
          header={
            <>
              <SearchField value={query} onChangeText={setQuery} placeholder="ابحث باسم الطالب" testID="students-search" />
              <ChipRow>
                {SORTS.map((item) => (
                  <Chip
                    key={item.value}
                    label={item.label}
                    selected={sort === item.value}
                    onPress={() => setSort(item.value)}
                    testID={`sort-${item.value}`}
                  />
                ))}
              </ChipRow>
            </>
          }
          placeholder={
            pages.first.loading ? (
              <SkeletonList rows={7} />
            ) : pages.first.error ? (
              <LoadError title="تعذّر تحميل الطلاب" message={pages.first.error} onRetry={pages.first.reload} />
            ) : search ? (
              <StateView
                icon="search"
                title={`لا يوجد طالب باسم «${search}»`}
                text="تحقّق من الكتابة، أو ابحث باللقب."
                action="مسح البحث"
                onAction={() => setQuery('')}
              />
            ) : (
              <StateView icon="users" title="لا يوجد طلاب بعد" text="يظهر هنا طلاب أقسامك عند تسجيلهم." />
            )
          }
        />
      </Screen>
      {manages ? (
        <Button
          label="طالب جديد"
          icon="userPlus"
          size="lg"
          onPress={() => router.push('/student-form')}
          style={[styles.add, { bottom: tablet ? insets.bottom + 20 : 16 }]}
          testID="add-student"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  add: {
    position: 'absolute',
    end: 16,
    boxShadow: '0 4px 12px -2px rgba(0, 0, 0, 0.24)',
  },
});
