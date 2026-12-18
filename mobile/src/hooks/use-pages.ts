import { useState } from 'react';

import { ApiError } from '@/api/client';
import type { Paginated } from '@/api/types';
import { useCached } from '@/sync/hooks';

/**
 * A paginated list: the first page is cached for offline use, the following
 * ones are fetched as the user reaches the end and kept in memory.
 */
export function usePages<T extends { id: string | number }, P extends Paginated<T>>(
  key: string | null,
  load: (page: number) => Promise<P>,
) {
  const first = useCached<P>(key, () => load(1));
  const [extra, setExtra] = useState<{ key: string | null; at: number | null; items: T[]; page: number }>({
    key: null,
    at: null,
    items: [],
    page: 1,
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);

  // Later pages only go with the first page they were fetched after.
  const current = extra.key === key && extra.at === first.updatedAt;
  const items = current ? extra.items : [];
  const page = current ? extra.page : 1;
  const lastPage = first.data?.meta.last_page ?? 1;

  const loadMore = async () => {
    if (loadingMore || first.loading || page >= lastPage) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const result = await load(page + 1);
      setExtra({ key, at: first.updatedAt, items: [...items, ...result.data], page: page + 1 });
    } catch (error) {
      setMoreError(error instanceof ApiError ? error.message : 'تعذّر تحميل المزيد');
    } finally {
      setLoadingMore(false);
    }
  };

  const seen = new Set<string | number>();
  const data = [...(first.data?.data ?? []), ...items].filter((item) => !seen.has(item.id) && seen.add(item.id));

  return { first, data, hasMore: page < lastPage, loadMore, loadingMore, moreError };
}
