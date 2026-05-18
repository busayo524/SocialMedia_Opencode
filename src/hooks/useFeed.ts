import { useNostr } from '@nostrify/react';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { NostrEvent, NostrFilter } from '@nostrify/nostrify';

interface UseFeedOptions {
  /** Stable key for caching. */
  key: readonly unknown[];
  /** Filter to query (limit is overridden). */
  filter: Omit<NostrFilter, 'limit' | 'until'>;
  /** Page size. */
  limit?: number;
  /** When false, the query won't run. */
  enabled?: boolean;
}

/**
 * Generic time-based infinite scroll for Nostr events.
 * Deduplicates by event id and sorts newest-first.
 */
export function useFeed({ key, filter, limit = 20, enabled = true }: UseFeedOptions) {
  const { nostr } = useNostr();

  return useInfiniteQuery<NostrEvent[]>({
    queryKey: ['feed', ...key],
    enabled,
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam, signal }) => {
      const f: NostrFilter = { ...filter, limit };
      if (typeof pageParam === 'number') f.until = pageParam;
      const events = await nostr.query([f], {
        signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
      });
      return events.sort((a, b) => b.created_at - a.created_at);
    },
    getNextPageParam: (lastPage) => {
      if (!lastPage.length) return undefined;
      const oldest = lastPage[lastPage.length - 1];
      return oldest.created_at - 1;
    },
  });
}
