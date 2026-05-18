import { useEffect, useMemo, useState } from 'react';
import { useSeoMeta } from '@unhead/react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useNostr } from '@nostrify/react';
import { useQuery } from '@tanstack/react-query';
import type { NostrEvent } from '@nostrify/nostrify';
import { nip19 } from 'nostr-tools';
import { AppLayout } from '@/components/layout/AppLayout';
import { PostCard } from '@/components/feed/PostCard';
import { ComposeBox } from '@/components/feed/ComposeBox';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import NotFound from './NotFound';

interface NotePageProps {
  eventId: string;
  /** Optional author hint for filter narrowing. */
  author?: string;
  /** Optional kind hint. */
  kind?: number;
}

export function NotePage({ eventId, author, kind }: NotePageProps) {
  const { nostr } = useNostr();
  const { user } = useCurrentUser();
  const [now, setNow] = useState(0);

  // Force re-fetch on mount/route change.
  useEffect(() => setNow(Date.now()), [eventId]);

  const eventQuery = useQuery<NostrEvent | null>({
    queryKey: ['event', eventId, now],
    queryFn: async ({ signal }) => {
      const filter: Parameters<typeof nostr.query>[0][0] = { ids: [eventId], limit: 1 };
      if (author) filter.authors = [author];
      if (typeof kind === 'number') filter.kinds = [kind];
      const events = await nostr.query([filter], {
        signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
      });
      return events[0] ?? null;
    },
  });

  const event = eventQuery.data;

  // Fetch replies (kind 1 events that e-tag this id).
  const repliesQuery = useQuery<NostrEvent[]>({
    queryKey: ['replies', eventId],
    enabled: Boolean(event),
    queryFn: async ({ signal }) => {
      const events = await nostr.query(
        [{ kinds: [1, 1111], '#e': [eventId], limit: 100 }],
        { signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]) },
      );
      return events.sort((a, b) => a.created_at - b.created_at);
    },
  });

  // Find the root of the conversation, if any.
  const rootId = useMemo(() => {
    if (!event) return undefined;
    const rootTag = event.tags.find(([n, , , m]) => n === 'e' && m === 'root');
    if (rootTag) return rootTag[1];
    // If there is exactly one e-tag with no marker (legacy), treat it as the parent.
    const eTags = event.tags.filter(([n]) => n === 'e');
    if (eTags.length === 1) return eTags[0][1];
    return undefined;
  }, [event]);

  const rootQuery = useQuery<NostrEvent | null>({
    queryKey: ['event', rootId ?? ''],
    enabled: Boolean(rootId) && rootId !== eventId,
    queryFn: async ({ signal }) => {
      if (!rootId) return null;
      const events = await nostr.query([{ ids: [rootId], limit: 1 }], {
        signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
      });
      return events[0] ?? null;
    },
  });

  useSeoMeta({
    title: event
      ? `Chirp by ${event.pubkey.slice(0, 8)} — ChirpNest`
      : 'Chirp — ChirpNest',
    description: event?.content.slice(0, 160),
  });

  if (eventQuery.isLoading) {
    return (
      <AppLayout title="Chirp">
        <div className="space-y-3 p-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </AppLayout>
    );
  }

  if (!event) return <NotFound />;

  return (
    <AppLayout
      title={
        <div className="flex items-center gap-2">
          <Link to="/" aria-label="Back" className="rounded-full p-2 hover:bg-muted">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span>Chirp</span>
        </div>
      }
    >
      {rootQuery.data && rootQuery.data.id !== event.id && (
        <PostCard event={rootQuery.data} />
      )}

      <PostCard event={event} detail disableNavigation />

      {user && (
        <ComposeBox
          replyTo={event}
          placeholder="Chirp your reply"
          compact
          className="border-b"
        />
      )}

      <div className="border-b bg-muted/30 px-4 py-2 text-xs font-medium text-muted-foreground">
        Replies
      </div>
      {repliesQuery.isLoading ? (
        <div className="space-y-3 p-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : !repliesQuery.data?.length ? (
        <div className="p-6">
          <Card className="border-dashed">
            <CardContent className="py-10 text-center">
              <p className="text-muted-foreground">Be the first to reply.</p>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="divide-y">
          {repliesQuery.data
            .filter((e) => e.kind === 1)
            .map((reply) => (
              <PostCard key={reply.id} event={reply} />
            ))}
        </div>
      )}
    </AppLayout>
  );
}

interface NotePageWrapperProps {
  eventId: string;
  author?: string;
  kind?: number;
}

export default function NotePageDefault(props: NotePageWrapperProps) {
  // Just for naming consistency.
  void nip19;
  return <NotePage {...props} />;
}
