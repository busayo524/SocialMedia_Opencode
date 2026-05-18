import { Link } from 'react-router-dom';
import { useNostr } from '@nostrify/react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface TrendingHashtagsProps {
  className?: string;
}

/** Aggregate recent kind-1 notes to produce a "trending" list of t-tags. */
export function TrendingHashtags({ className }: TrendingHashtagsProps) {
  const { nostr } = useNostr();

  const query = useQuery({
    queryKey: ['trending-hashtags'],
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const since = Math.floor(Date.now() / 1000) - 60 * 60 * 12; // last 12h
      const events = await nostr.query(
        [{ kinds: [1], since, limit: 400 }],
        { signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]) },
      );
      const counts = new Map<string, number>();
      for (const ev of events) {
        const seen = new Set<string>();
        for (const [n, v] of ev.tags) {
          if (n !== 't' || typeof v !== 'string') continue;
          const tag = v.toLowerCase();
          if (!/^[\p{L}\p{N}_]{2,30}$/u.test(tag)) continue;
          if (seen.has(tag)) continue;
          seen.add(tag);
          counts.set(tag, (counts.get(tag) || 0) + 1);
        }
      }
      return Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([tag, count]) => ({ tag, count }));
    },
  });

  return (
    <Card className={cn('overflow-hidden rounded-2xl border-0 bg-muted/50 py-2', className)}>
      <CardHeader className="px-4 pb-2 pt-3">
        <CardTitle className="text-lg">Trending</CardTitle>
      </CardHeader>
      <CardContent className="px-0 py-0">
        {query.isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-1">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
          </div>
        ) : !query.data?.length ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">
            No trends yet. Check back soon.
          </p>
        ) : (
          query.data.map(({ tag, count }) => (
            <Link
              key={tag}
              to={`/t/${encodeURIComponent(tag)}`}
              className="flex flex-col px-4 py-2.5 hover:bg-background/60"
            >
              <span className="text-xs text-muted-foreground">Trending</span>
              <span className="text-[15px] font-bold">#{tag}</span>
              <span className="text-xs text-muted-foreground">
                {count} {count === 1 ? 'chirp' : 'chirps'}
              </span>
            </Link>
          ))
        )}
      </CardContent>
    </Card>
  );
}
