import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SyncBanner } from '@/components/sync-banner';
import { Button } from '@/components/ui/button';
import type { usePages } from '@/hooks/use-pages';
import { useTheme } from '@/theme/use-theme';

type PagedListProps<T extends { id: string | number }> = {
  pages: Pick<ReturnType<typeof usePages>, 'hasMore' | 'loadMore' | 'loadingMore' | 'moreError'> & {
    first: { loading: boolean; data: unknown; reload: () => void };
    data: T[];
  };
  renderItem: (item: T) => ReactElement;
  header: ReactElement;
  /** Loading, error or empty state, shown when there are no rows. */
  placeholder: ReactElement;
  columns?: number;
  /** Room for a floating button over the last row. */
  bottomSpace?: number;
};

/** Long list that loads its next page as the end comes into view. */
export function PagedList<T extends { id: string | number }>({
  pages,
  renderItem,
  header,
  placeholder,
  columns = 1,
  bottomSpace = 32,
}: PagedListProps<T>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <FlatList
      key={columns}
      data={pages.data}
      keyExtractor={(item) => String(item.id)}
      numColumns={columns}
      renderItem={({ item }) => <View style={columns > 1 ? { width: `${100 / columns}%`, paddingHorizontal: 6 } : undefined}>{renderItem(item)}</View>}
      ItemSeparatorComponent={Gap}
      ListHeaderComponent={
        <View style={[styles.header, columns > 1 && styles.headerWide]}>
          <SyncBanner />
          {header}
        </View>
      }
      ListEmptyComponent={placeholder}
      ListFooterComponent={
        pages.loadingMore ? (
          <ActivityIndicator color={theme.fgMuted} style={styles.more} />
        ) : pages.moreError ? (
          <Button label="إعادة المحاولة" variant="outline" onPress={pages.loadMore} style={styles.more} />
        ) : null
      }
      onEndReached={pages.moreError ? undefined : pages.loadMore}
      onEndReachedThreshold={0.4}
      contentContainerStyle={[styles.content, columns > 1 && styles.contentWide, { paddingBottom: insets.bottom + bottomSpace }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={pages.first.loading && pages.first.data !== null} onRefresh={pages.first.reload} />
      }
    />
  );
}

function Gap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  contentWide: {
    paddingHorizontal: 10,
  },
  header: {
    gap: 12,
    paddingBottom: 12,
  },
  headerWide: {
    paddingHorizontal: 6,
  },
  gap: {
    height: 12,
  },
  more: {
    marginTop: 16,
  },
});
