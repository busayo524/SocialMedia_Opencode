import { useEffect, useMemo } from 'react';
import { useInView } from 'react-intersection-observer';
import { Loader2 } from 'lucide-react';
import type { NostrEvent } from '@nostrify/nostrify';
import { PostCard } from './PostCard';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

type FeedQuery = {
  data: { pages: NostrEvent[][] } | undefined;
  isLoading: boolean;
  isError: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => void;
};

interface TimelineProps {
  query: FeedQuery;
  /** When true, unwrap kind 6 reposts to show the original event with a "reposted by" header. */
  unwrapReposts?: boolean;
  /** Custom empty state. */
  emptyState?: React.ReactNode;
  className?: string;
}

/** Try to extract the original event from a kind-6 repost. */
function unwrapRepost(repost: NostrEvent): NostrEvent | null {
  try {
    if (!repost.content) return null;
    const inner = JSON.parse(repost.content) as NostrEvent;
    if (
      typeof inner === 'object' &&
      inner &&
      typeof inner.id === 'string' &&
      typeof inner.pubkey === 'string' &&
      typeof inner.kind === 'number' &&
      typeof inner.created_at === 'number' &&
      typeof inner.content === 'string' &&
      Array.isArray(inner.tags)
    ) {
      return inner;
    }
  } catch {
    // ignore
  }
  return null;
}

export function Timeline({ query, unwrapReposts, emptyState, className }: TimelineProps) {
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const { ref, inView } = useInView({ rootMargin: '600px 0px' });

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const items = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ event: NostrEvent; repostedBy?: string }> = [];
    for (const ev of data?.pages.flat() ?? []) {
      if (unwrapReposts && ev.kind === 6) {
        const inner = unwrapRepost(ev);
        if (inner) {
          if (seen.has(inner.id)) continue;
          seen.add(inner.id);
          out.push({ event: inner, repostedBy: ev.pubkey });
          continue;
        }
      }
      if (!ev.id || seen.has(ev.id)) continue;
      seen.add(ev.id);
      out.push({ event: ev });
    }
    return out;
  }, [data?.pages, unwrapReposts]);

  if (isLoading) {
    return (
      <div className={cn('divide-y', className)}>
        {Array.from({ length: 6 }).map((_, i) => (
          <PostSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className={cn('p-6', className)}>
        <Card className="border-dashed">
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              Couldn't load chirps. Check your relay connections and try again.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className={cn('p-6', className)}>
        {emptyState ?? (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center">
              <p className="mx-auto max-w-sm text-muted-foreground">
                No chirps here yet. Follow some people or check back soon.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col', className)}>
      {items.map(({ event, repostedBy }) => (
        <PostCard key={event.id + (repostedBy ?? '')} event={event} repostedBy={repostedBy} />
      ))}
      <div ref={ref} className="py-6 text-center text-muted-foreground">
        {isFetchingNextPage ? (
          <Loader2 className="mx-auto h-5 w-5 animate-spin" />
        ) : hasNextPage ? (
          <span className="text-xs">Scroll for more</span>
        ) : (
          <span className="text-xs">You're all caught up</span>
        )}
      </div>
    </div>
  );
}

function PostSkeleton() {
  return (
    <div className="border-b px-4 py-3">
      <div className="flex gap-3">
        <Avatar className="h-10 w-10">
          <AvatarFallback>
            <Skeleton className="h-full w-full rounded-full" />
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 space-y-2">
          <div className="flex gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      </div>
    </div>
  );
}
