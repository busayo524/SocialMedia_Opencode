import { useSeoMeta } from '@unhead/react';
import { Link } from 'react-router-dom';
import { nip19 } from 'nostr-tools';
import { useNostr } from '@nostrify/react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useInView } from 'react-intersection-observer';
import { useEffect, useMemo } from 'react';
import { Loader2, Heart, MessageCircle, Repeat2, Zap } from 'lucide-react';
import type { NostrEvent } from '@nostrify/nostrify';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useAuthor } from '@/hooks/useAuthor';
import { LoginArea } from '@/components/auth/LoginArea';
import { genUserName } from '@/lib/genUserName';
import { sanitizeUrl } from '@/lib/sanitizeUrl';
import { cn } from '@/lib/utils';

const NotificationsPage = () => {
  useSeoMeta({
    title: 'Notifications — ChirpNest',
    description: 'See who replied, reposted, liked, and zapped your chirps.',
  });

  const { user } = useCurrentUser();
  const { nostr } = useNostr();
  const { ref, inView } = useInView({ rootMargin: '400px 0px' });

  const query = useInfiniteQuery({
    queryKey: ['notifications', user?.pubkey ?? ''],
    enabled: Boolean(user),
    initialPageParam: undefined as number | undefined,
    queryFn: async ({ pageParam, signal }) => {
      if (!user) return [];
      const filter: Parameters<typeof nostr.query>[0][0] = {
        kinds: [1, 6, 7, 9735],
        '#p': [user.pubkey],
        limit: 30,
      };
      if (typeof pageParam === 'number') filter.until = pageParam;
      const events = await nostr.query([filter], {
        signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
      });
      // Don't show self-notifications
      return events
        .filter((e) => e.pubkey !== user.pubkey)
        .sort((a, b) => b.created_at - a.created_at);
    },
    getNextPageParam: (last) => (last.length ? last[last.length - 1].created_at - 1 : undefined),
  });

  useEffect(() => {
    if (inView && query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
  }, [inView, query]);

  const items = useMemo(() => {
    const seen = new Set<string>();
    return (query.data?.pages.flat() ?? []).filter((e) => {
      if (seen.has(e.id)) return false;
      seen.add(e.id);
      return true;
    });
  }, [query.data?.pages]);

  if (!user) {
    return (
      <AppLayout title="Notifications">
        <div className="p-6">
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <p className="max-w-sm text-muted-foreground">
                Log in to see who's been reacting to your chirps.
              </p>
              <LoginArea />
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Notifications">
      {query.isLoading ? (
        <div className="divide-y">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex gap-3 p-4">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : !items.length ? (
        <div className="p-6">
          <Card className="border-dashed">
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">
                You have no notifications yet. Start chirping!
              </p>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="divide-y">
          {items.map((ev) => (
            <NotificationItem key={ev.id} event={ev} />
          ))}
          <div ref={ref} className="py-6 text-center text-muted-foreground">
            {query.isFetchingNextPage ? (
              <Loader2 className="mx-auto h-5 w-5 animate-spin" />
            ) : query.hasNextPage ? (
              <span className="text-xs">Scroll for more</span>
            ) : (
              <span className="text-xs">No more notifications</span>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
};

function NotificationItem({ event }: { event: NostrEvent }) {
  const author = useAuthor(event.pubkey);
  const metadata = author.data?.metadata;
  const name = metadata?.display_name || metadata?.name || genUserName(event.pubkey);
  const eTag = event.tags.find(([n]) => n === 'e')?.[1];
  const link = eTag
    ? `/${nip19.neventEncode({ id: eTag, author: event.pubkey })}`
    : `/${nip19.npubEncode(event.pubkey)}`;

  let icon, label, color;
  switch (event.kind) {
    case 1:
      icon = <MessageCircle className="h-5 w-5" />;
      label = 'replied to your chirp';
      color = 'text-primary';
      break;
    case 6:
      icon = <Repeat2 className="h-5 w-5" />;
      label = 'reposted your chirp';
      color = 'text-green-500';
      break;
    case 7: {
      const isNeg = event.content === '-' || event.content === '👎';
      icon = <Heart className={cn('h-5 w-5', !isNeg && 'fill-current')} />;
      label = isNeg ? 'disliked your chirp' : 'liked your chirp';
      color = isNeg ? 'text-muted-foreground' : 'text-rose-500';
      break;
    }
    case 9735:
      icon = <Zap className="h-5 w-5 fill-current" />;
      label = 'zapped your chirp';
      color = 'text-amber-500';
      break;
    default:
      icon = <MessageCircle className="h-5 w-5" />;
      label = 'interacted with you';
      color = 'text-muted-foreground';
  }

  return (
    <Link
      to={link}
      className="flex gap-3 px-4 py-3 hover:bg-muted/40"
    >
      <div className={cn('shrink-0', color)}>{icon}</div>
      <div className="flex min-w-0 flex-1 flex-col">
        <Avatar className="mb-2 h-9 w-9">
          <AvatarImage src={sanitizeUrl(metadata?.picture) || undefined} alt="" />
          <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
        <p className="text-[15px]">
          <span className="font-semibold">{name}</span>{' '}
          <span className="text-muted-foreground">{label}</span>
        </p>
        {event.kind === 1 && event.content && (
          <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{event.content}</p>
        )}
        {event.kind === 7 && event.content && event.content !== '+' && (
          <p className="mt-1 text-2xl">{event.content}</p>
        )}
      </div>
    </Link>
  );
}

export default NotificationsPage;
