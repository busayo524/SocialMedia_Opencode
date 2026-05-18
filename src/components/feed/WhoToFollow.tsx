import { Link } from 'react-router-dom';
import { nip19 } from 'nostr-tools';
import { useNostr } from '@nostrify/react';
import { useQuery } from '@tanstack/react-query';
import type { NostrEvent, NostrMetadata } from '@nostrify/nostrify';
import { NSchema as n } from '@nostrify/nostrify';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { FollowButton } from '@/components/feed/FollowButton';
import { genUserName } from '@/lib/genUserName';
import { sanitizeUrl } from '@/lib/sanitizeUrl';
import { cn } from '@/lib/utils';

interface WhoToFollowProps {
  className?: string;
}

/** Naive "who to follow" — surfaces recently-active authors with profile metadata. */
export function WhoToFollow({ className }: WhoToFollowProps) {
  const { nostr } = useNostr();

  const query = useQuery({
    queryKey: ['who-to-follow'],
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const since = Math.floor(Date.now() / 1000) - 60 * 60 * 6;
      const notes = await nostr.query(
        [{ kinds: [1], since, limit: 120 }],
        { signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]) },
      );
      const authorCount = new Map<string, number>();
      for (const ev of notes) {
        authorCount.set(ev.pubkey, (authorCount.get(ev.pubkey) || 0) + 1);
      }
      const candidates = Array.from(authorCount.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30)
        .map(([pk]) => pk);

      if (!candidates.length) return [] as Array<{ pubkey: string; metadata?: NostrMetadata }>;

      const profiles = await nostr.query(
        [{ kinds: [0], authors: candidates, limit: candidates.length }],
        { signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]) },
      );

      const byKey = new Map<string, NostrEvent>();
      for (const p of profiles) {
        const prev = byKey.get(p.pubkey);
        if (!prev || prev.created_at < p.created_at) byKey.set(p.pubkey, p);
      }

      const enriched = candidates
        .map((pk) => {
          const ev = byKey.get(pk);
          if (!ev) return null;
          try {
            const metadata = n.json().pipe(n.metadata()).parse(ev.content);
            // Skip empty / bot-y / nameless profiles
            if (metadata.bot) return null;
            if (!metadata.name && !metadata.display_name && !metadata.picture) return null;
            return { pubkey: pk, metadata };
          } catch {
            return null;
          }
        })
        .filter((v): v is { pubkey: string; metadata: NostrMetadata } => Boolean(v))
        .slice(0, 5);

      return enriched;
    },
  });

  return (
    <Card className={cn('overflow-hidden rounded-2xl border-0 bg-muted/50 py-2', className)}>
      <CardHeader className="px-4 pb-2 pt-3">
        <CardTitle className="text-lg">Who to follow</CardTitle>
      </CardHeader>
      <CardContent className="px-0 py-0">
        {query.isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <Skeleton className="h-8 w-20 rounded-full" />
              </div>
            ))}
          </div>
        ) : !query.data?.length ? (
          <p className="px-4 py-3 text-sm text-muted-foreground">
            No suggestions right now.
          </p>
        ) : (
          query.data.map(({ pubkey, metadata }) => {
            const name = metadata?.display_name || metadata?.name || genUserName(pubkey);
            const handle = metadata?.name ? `@${metadata.name}` : '';
            return (
              <div key={pubkey} className="flex items-center gap-3 px-4 py-2.5 hover:bg-background/60">
                <Link to={`/${nip19.npubEncode(pubkey)}`} className="shrink-0">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={sanitizeUrl(metadata?.picture) || undefined} alt="" />
                    <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
                  </Avatar>
                </Link>
                <Link
                  to={`/${nip19.npubEncode(pubkey)}`}
                  className="min-w-0 flex-1"
                >
                  <div className="truncate text-sm font-semibold">{name}</div>
                  {handle && (
                    <div className="truncate text-xs text-muted-foreground">{handle}</div>
                  )}
                </Link>
                <FollowButton pubkey={pubkey} size="sm" />
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
