import { useCallback, useState } from "react";

// Wraps the cursor-pagination shape shared by /api/jobs/all, /api/applications/my-applications
// and /api/applications/job-requests/{id}: an accumulating items array, an opaque next_cursor,
// and a "load more" button that's disabled while a page is in flight or none remain.
export function usePagination(fetchPage) {
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const loadFirstPage = useCallback(async () => {
    setIsLoading(true);
    try {
      const { items: newItems, next_cursor } = await fetchPage(null);
      setItems(newItems);
      setCursor(next_cursor || null);
      setHasMore(!!next_cursor);
      return newItems;
    } finally {
      setIsLoading(false);
    }
  }, [fetchPage]);

  const loadMore = useCallback(async () => {
    if (!hasMore || isLoading || !cursor) return;
    setIsLoading(true);
    try {
      const { items: newItems, next_cursor } = await fetchPage(cursor);
      setItems((prev) => prev.concat(newItems));
      setCursor(next_cursor || null);
      setHasMore(!!next_cursor);
    } finally {
      setIsLoading(false);
    }
  }, [fetchPage, cursor, hasMore, isLoading]);

  return { items, isLoading, hasMore, loadFirstPage, loadMore, setItems };
}
